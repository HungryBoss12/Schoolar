"use server";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { cookies } from "next/headers";
import { schema, service } from "../server/service";

let connection: DatabaseSync;
function database() {
  if (connection) return connection;
  mkdirSync("data", { recursive: true });
  connection = new DatabaseSync(process.env.SCHOOLAR_DB || "data/schoolar.db");
  connection.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
${schema}`);
  return connection;
}
async function api() {
  const jar = await cookies();
  return service(
    database(),
    {
      get: () => jar.get("schoolar")?.value || "",
      set(token) {
        if (!token) jar.delete("schoolar");
        else
          jar.set("schoolar", token, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 2592000,
            path: "/",
          });
      },
    },
    process.env.HIDE_SAMPLES === "1",
  );
}
export async function loadState() {
  return (await api()).loadState();
}
export async function busySlots(tutor: number) {
  return (await api()).busySlots(tutor);
}
export async function act(form: FormData) {
  return (await api()).act(form);
}
