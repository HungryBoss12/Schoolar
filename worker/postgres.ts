import type { SqlStorage } from "@cloudflare/workers-types";

const keys = {
  users: ["id"],
  sessions: ["token"],
  favorites: ["uid", "tutor"],
  applications: ["id"],
  lessons: ["id"],
  exams: ["id"],
  seats: ["exam", "number"],
  papers: ["exam", "email", "part"],
} as const;
type Table = keyof typeof keys;
const tables = Object.keys(keys) as Table[];
type Row = Record<string, string | number | null>;
type Snapshot = Partial<Record<Table, Row[]>>;
type Delta = Partial<Record<Table, { remove: Row[]; put: Row[] }>>;

function changes(before: Snapshot, after: Snapshot) {
  const delta: Delta = {};
  for (const table of tables) {
    const index = (rows: Row[] = []) =>
      new Map(
        rows.map((row) => [
          JSON.stringify(keys[table].map((k) => row[k])),
          row,
        ]),
      );
    const old = index(before[table]),
      next = index(after[table]);
    const changed = (a: typeof old, b: typeof old) =>
      Array.from(a)
        .filter(
          ([id, row]) => JSON.stringify(row) !== JSON.stringify(b.get(id)),
        )
        .map(([, row]) => row);
    const remove = changed(old, next),
      put = changed(next, old);
    if (remove.length || put.length) delta[table] = { remove, put };
  }
  return delta;
}

// Postgres is authoritative. SQLite runs the existing synchronous queries
// against a local projection. Refresh it on cold starts or external edits.
export class Postgres {
  private revision: number | null = null;
  private queue = Promise.resolve();
  constructor(
    private sql: SqlStorage,
    private secret: string,
  ) {}
  private async sync(delta: Delta | null) {
    const response = await fetch(
      "https://fzlawmxazlqcbmwvuzpm.supabase.co/rest/v1/rpc/schoolar_sync",
      {
        method: "POST",
        headers: {
          apikey: "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          secret: this.secret,
          expected: this.revision,
          delta,
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok) throw Error("Postgres sync failed: " + response.status);
    return (await response.json()) as { revision: number; tables: Snapshot };
  }
  private snapshot() {
    const result: Snapshot = {};
    for (const table of tables) {
      result[table] = this.sql
        .exec("select * from " + table)
        .toArray()
        .map((row) =>
          Object.fromEntries(
            Object.entries(row).map(([k, v]) => [
              k,
              v instanceof ArrayBuffer ? Buffer.from(v).toString("hex") : v,
            ]),
          ),
        );
    }
    return result;
  }
  private restore(data: Snapshot) {
    for (const table of tables) {
      const rows = data[table];
      if (!rows) throw Error("Incomplete Postgres snapshot");
      const fields = this.sql.exec(
        "select * from " + table + " limit 0",
      ).columnNames;
      this.sql.exec("delete from " + table);
      for (const row of rows) {
        this.sql.exec(
          "insert into " +
            table +
            " values(" +
            fields.map(() => "?").join(",") +
            ")",
          ...fields.map((k) =>
            k === "password" && row[k] !== null
              ? Buffer.from(String(row[k]), "hex")
              : row[k],
          ),
        );
      }
    }
  }
  async run(write: boolean, handle: () => Promise<Response>) {
    const request = this.queue.then(async () => {
      const remote = await this.sync(null);
      if (remote.revision === 0) {
        this.revision = 0;
        this.revision = (
          await this.sync(changes({}, this.snapshot()))
        ).revision;
      } else if (remote.revision !== this.revision) {
        this.restore(remote.tables);
        this.revision = remote.revision;
      }
      if (!write) return handle();
      const before = this.snapshot();
      const response = await handle();
      const delta = changes(before, this.snapshot());
      if (Object.keys(delta).length)
        this.revision = (await this.sync(delta)).revision;
      return response;
    });
    this.queue = request.then(
      () => {},
      () => {
        this.revision = null;
      },
    );
    return request.catch((err) => {
      console.error("Schoolar database unavailable", err.message);
      return new Response("Database temporarily unavailable", { status: 503 });
    });
  }
}
