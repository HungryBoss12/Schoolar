import type {
  DurableObjectNamespace,
  DurableObjectState,
  SqlStorage,
  SqlStorageValue,
} from "@cloudflare/workers-types";
import { timingSafeEqual } from "node:crypto";
import { schema, service, type Database } from "../server/service";

import { emailAction, verifiedIdentity } from "./identity";
import { supabaseAuth } from "./auth";
import { Postgres } from "./postgres";
interface Env {
  SUPABASE_SYNC_SECRET?: string;
  SCHOOL: DurableObjectNamespace;
  HIDE_SAMPLES?: string;
  ADMIN_SETUP_TOKEN?: string;
}

function row(raw: Record<string, SqlStorageValue>) {
  return Object.fromEntries(
    Object.entries(raw).map(([key, v]) => [
      key,
      v instanceof ArrayBuffer ? new Uint8Array(v) : v,
    ]),
  );
}
function adapter(sql: SqlStorage): Database {
  return {
    prepare(query) {
      return {
        get(...args) {
          const result = sql.exec(query, ...args).toArray()[0];
          return result && row(result);
        },
        all(...args) {
          return sql
            .exec(query, ...args)
            .toArray()
            .map(row);
        },
        run(...args) {
          sql.exec(query, ...args).toArray();
          return sql
            .exec<{ changes: number; lastInsertRowid: number }>(
              "SELECT changes() AS changes, last_insert_rowid() AS lastInsertRowid",
            )
            .one();
        },
      };
    },
  };
}

// All school data lives in one SQLite instance so booking and seat constraints
// are enforced across concurrent requests from every Worker location.
export class School {
  private db: Database;
  private postgres?: Postgres;
  constructor(
    ctx: DurableObjectState,
    private env: Env,
  ) {
    ctx.storage.sql.exec(schema);
    if (
      !ctx.storage.sql
        .exec("pragma table_info(users)")
        .toArray()
        .some((c) => c.name === "auth_id")
    )
      ctx.storage.sql.exec("alter table users add column auth_id text");
    this.db = adapter(ctx.storage.sql);
    if (env.SUPABASE_SYNC_SECRET)
      this.postgres = new Postgres(ctx.storage.sql, env.SUPABASE_SYNC_SECRET);
  }
  async fetch(request: Request) {
    if (this.postgres)
      return this.postgres.run(request.method === "POST", () =>
        this.handle(request),
      );
    if (new URL(request.url).hostname.endsWith(".workers.dev"))
      return new Response("Missing database configuration", { status: 503 });
    return this.handle(request);
  }
  private async handle(request: Request) {
    const url = new URL(request.url);
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    let token =
      request.headers
        .get("Cookie")
        ?.match(/(?:^|;\s*)schoolar=([a-f0-9]{64})(?:;|$)/)?.[1] || "";
    const api = service(
      this.db,
      {
        get: () => token,
        set(value) {
          token = value;
          const secure = url.protocol === "https:" ? "; Secure" : "";
          headers.set(
            "Set-Cookie",
            `schoolar=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 2592000 : 0}${secure}`,
          );
        },
      },
      this.env.HIDE_SAMPLES === "1",
      this.env.SUPABASE_SYNC_SECRET
        ? supabaseAuth(this.env.SUPABASE_SYNC_SECRET)
        : undefined,
    );
    if (request.method === "GET" && url.pathname === "/api/state")
      return Response.json(await api.loadState(), { headers });
    if (request.method === "GET" && url.pathname === "/api/slots")
      return Response.json(
        await api.busySlots(Number(url.searchParams.get("id"))),
        { headers },
      );
    if (request.method === "POST" && url.pathname === "/api/admin") {
      const key = this.env.ADMIN_SETUP_TOKEN;
      const provided = Buffer.from(request.headers.get("Authorization") || "");
      const expected = Buffer.from("Bearer " + key);
      if (
        !key ||
        key.length < 32 ||
        provided.length !== expected.length ||
        !timingSafeEqual(provided, expected)
      )
        return new Response(null, { status: 403 });
      const email = (await request.text()).trim().toLowerCase();
      const result = this.db
        .prepare("UPDATE users SET admin=1 WHERE email=?")
        .run(email);
      return new Response(null, { status: result.changes ? 204 : 404 });
    }
    if (request.method === "POST" && url.pathname === "/api/act") {
      if (request.headers.get("Origin") !== url.origin)
        return new Response(null, { status: 403 });
      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        return new Response(null, { status: 400 });
      }
      if (this.env.SUPABASE_SYNC_SECRET) {
        const action = String(form.get("action"));
        if (["signup", "forgot", "resend"].includes(action))
          return Response.json(await emailAction(form, this.db), { headers });
        const email = String(form.get("email") || "")
          .trim()
          .toLowerCase();
        const account =
          action === "login"
            ? this.db
                .prepare("select auth_id from users where email=?")
                .get(email)
            : null;
        if (
          action === "google" ||
          action === "reset" ||
          (action === "login" && (!account || account.auth_id))
        ) {
          const uid = await verifiedIdentity(form, this.db);
          if (!uid)
            return Response.json(
              {
                error:
                  action === "login"
                    ? "Check your credentials and confirm your email before logging in."
                    : "Unable to complete sign-in. Use a fresh link and try again.",
              },
              { headers },
            );
          return Response.json(await api.startSession(uid), { headers });
        }
      }
      return Response.json(await api.act(form), { headers });
    }
    return new Response(null, { status: 404 });
  }
}
export default {
  fetch(request: Request, env: Env) {
    const school = env.SCHOOL.getByName("schoolar");
    return school.fetch(
      request as unknown as Parameters<typeof school.fetch>[0],
    );
  },
};
