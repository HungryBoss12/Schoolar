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
import {
  clickMode,
  prepareClickCheckout,
  verifyClickWebhook,
} from "../lib/payments/click";
interface Env {
  SUPABASE_SYNC_SECRET?: string;
  SCHOOL: DurableObjectNamespace;
  HIDE_SAMPLES?: string;
  ADMIN_SETUP_TOKEN?: string;
  CLICK_MODE?: string;
  CLICK_MERCHANT_ID?: string;
  CLICK_SERVICE_ID?: string;
  CLICK_SECRET_KEY?: string;
  CLICK_STUB_SECRET?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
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
          action === "confirm" ||
          action === "reset" ||
          (action === "login" && (!account || account.auth_id))
        ) {
          const identity = await verifiedIdentity(form, this.db);
          if (identity === "unverified")
            return Response.json({ verificationRequired: true }, { headers });
          if (!identity)
            return Response.json(
              {
                error:
                  action === "login"
                    ? "Incorrect email or password."
                    : "Unable to complete sign-in. Use a fresh link and try again.",
              },
              { headers },
            );
          return Response.json(
            {
              ...(await api.startSession(identity.uid)),
              newAccount: identity.created,
            },
            { headers },
          );
        }
      }
      return Response.json(await api.act(form), { headers });
    }
    return new Response(null, { status: 404 });
  }
}
async function supabaseUser(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const result = await fetch(
    "https://fzlawmxazlqcbmwvuzpm.supabase.co/auth/v1/user",
    {
      headers: {
        apikey: "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n",
        Authorization: "Bearer " + token,
      },
    },
  );
  if (!result.ok) return null;
  return (await result.json()) as { id: string };
}

const supabaseUrl = "https://fzlawmxazlqcbmwvuzpm.supabase.co";
const supabaseKey = "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n";

async function loadBooking(token: string, bookingId: string) {
  const result = await fetch(
    `${supabaseUrl}/rest/v1/bookings?id=eq.${bookingId}&select=id,student_id,status,amount`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: "Bearer " + token,
      },
    },
  );
  if (!result.ok) return null;
  const rows = (await result.json()) as {
    id: string;
    student_id: string;
    status: string;
    amount: number | null;
  }[];
  return rows[0] ?? null;
}

async function confirmClick(env: Env, bookingId: string, amount: number) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to confirm Click payments.");
  const result = await fetch(
    `${supabaseUrl}/rest/v1/rpc/confirm_click_payment`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ booking_id: bookingId, amount }),
    },
  );
  if (!result.ok) throw new Error("Click confirmation failed");
  return result.json();
}

async function serviceBooking(env: Env, bookingId: string) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const result = await fetch(
    `${supabaseUrl}/rest/v1/bookings?id=eq.${bookingId}&select=id,status,amount`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      },
    },
  );
  if (!result.ok) return null;
  const rows = (await result.json()) as {
    id: string;
    status: string;
    amount: number | null;
  }[];
  return rows[0] ?? null;
}

async function handleClick(request: Request, env: Env) {
  const url = new URL(request.url);
  if (request.method === "POST" && url.pathname === "/api/click/prepare") {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const user = await supabaseUser(request);
    if (!user || !token) return new Response(null, { status: 401 });
    const body = (await request.json()) as {
      bookingId?: string;
      returnUrl?: string;
    };
    if (!body.bookingId || !body.returnUrl)
      return Response.json({ error: "Missing booking." }, { status: 400 });
    const booking = await loadBooking(token, body.bookingId);
    if (!booking || booking.student_id !== user.id || booking.status !== "accepted")
      return Response.json({ error: "Payment unlocks only after the tutor accepts." }, { status: 409 });
    try {
      const checkout = prepareClickCheckout(env, {
        bookingId: booking.id,
        amount: Number(booking.amount || 0),
        returnUrl: body.returnUrl,
      });
      if (checkout.mode === "stub") {
        if (!env.SUPABASE_SERVICE_ROLE_KEY)
          return Response.json(
            { error: "SUPABASE_SERVICE_ROLE_KEY is required to confirm Click payments." },
            { status: 503 },
          );
        await confirmClick(env, booking.id, Number(booking.amount || 0));
        return Response.json({ mode: "stub", confirmed: true });
      }
      return Response.json(checkout);
    } catch (cause) {
      return Response.json(
        { error: cause instanceof Error ? cause.message : "Click is unavailable." },
        { status: 503 },
      );
    }
  }
  if (request.method === "POST" && url.pathname === "/api/click/webhook") {
    const body = (await request.json()) as {
      bookingId?: string;
      amount?: number;
      signature?: string;
      stubSecret?: string;
    };
    const booking = await serviceBooking(env, body.bookingId || "");
    if (!booking || booking.status !== "accepted")
      return new Response(null, { status: 409 });
    const amount = Number(booking.amount || 0);
    if (body.amount != null && Number(body.amount) !== amount)
      return new Response(null, { status: 409 });
    const ok = await verifyClickWebhook(env, {
      bookingId: body.bookingId || "",
      amount,
      signature: body.signature,
      stubSecret: body.stubSecret,
    });
    if (!ok) return new Response(null, { status: 403 });
    try {
      return Response.json(await confirmClick(env, booking.id, amount));
    } catch (cause) {
      return Response.json(
        { error: cause instanceof Error ? cause.message : "Webhook failed." },
        { status: 503 },
      );
    }
  }
  return new Response(null, { status: 404 });
}

function randomPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

async function loadCallerProfile(token: string, userId: string) {
  const result = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${userId}&select=id,role,is_banned`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: "Bearer " + token,
      },
    },
  );
  if (!result.ok) return null;
  const rows = (await result.json()) as {
    id: string;
    role: string;
    is_banned: boolean;
  }[];
  return rows[0] ?? null;
}

async function handleAdminStatus(request: Request, env: Env) {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const user = await supabaseUser(request);
  if (!user || !token) return Response.json({ error: "Sign in as an admin." }, { status: 401 });
  const profile = await loadCallerProfile(token, user.id);
  if (!profile || profile.role !== "master_admin" || profile.is_banned)
    return Response.json({ error: "Only the master admin can read API status." }, { status: 403 });

  const origin = new URL(request.url).origin;
  const mode = clickMode(env);
  const clickConfigured =
    mode === "live"
      ? Boolean(env.CLICK_MERCHANT_ID && env.CLICK_SERVICE_ID && env.CLICK_SECRET_KEY)
      : Boolean(env.CLICK_STUB_SECRET);

  return Response.json({
    clickMode: mode,
    clickConfigured,
    supabaseServiceConfigured: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
    webhookUrls: {
      clickPrepare: origin + "/api/click/prepare",
      clickWebhook: origin + "/api/click/webhook",
    },
  });
}

async function handleImportTesters(request: Request, env: Env) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const user = await supabaseUser(request);
  if (!user || !token) return Response.json({ error: "Sign in as an admin." }, { status: 401 });
  const profile = await loadCallerProfile(token, user.id);
  if (!profile || (profile.role !== "tadmin" && profile.role !== "master_admin") || profile.is_banned)
    return Response.json({ error: "Only testing admins can import testers." }, { status: 403 });
  if (!env.SUPABASE_SERVICE_ROLE_KEY)
    return Response.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required to import testers." },
      { status: 503 },
    );

  const body = (await request.json()) as {
    rows?: Array<{ full_name?: string; email?: string; password?: string }>;
  };
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const created: Array<{ full_name: string; email: string; password: string }> = [];
  const skipped: Array<{ email: string; reason: string }> = [];
  const errors: Array<{ email: string; reason: string }> = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const fullName = (row.full_name || "").trim();
    const email = (row.email || "").trim().toLowerCase();
    if (!fullName || !email || !email.includes("@")) {
      errors.push({ email: email || "(missing)", reason: "full_name and a valid email are required" });
      continue;
    }
    if (seen.has(email)) {
      skipped.push({ email, reason: "duplicate email in file" });
      continue;
    }
    seen.add(email);
    const password = (row.password || "").trim() || randomPassword();
    const createdUser = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      }),
    });
    const createdBody = (await createdUser.json()) as { id?: string; msg?: string; error_code?: string };
    if (!createdUser.ok || !createdBody.id) {
      const reason = createdBody.msg || "could not create account";
      if (reason.toLowerCase().includes("already") || createdUser.status === 422)
        skipped.push({ email, reason: "email already exists" });
      else errors.push({ email, reason });
      continue;
    }
    const profileInsert = await fetch(`${supabaseUrl}/rest/v1/profiles`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        id: createdBody.id,
        role: "tester",
        full_name: fullName,
        onboarding_completed: true,
        is_banned: false,
      }),
    });
    if (!profileInsert.ok) {
      errors.push({ email, reason: "account created but profile insert failed" });
      continue;
    }
    created.push({ full_name: fullName, email, password });
  }

  await fetch(`${supabaseUrl}/rest/v1/rpc/admin_record_tester_import`, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_created_count: created.length,
      p_skipped_count: skipped.length,
    }),
  });

  const credentialsCsv = [
    "full_name,email,password",
    ...created.map(
      (row) => `${csvEscape(row.full_name)},${csvEscape(row.email)},${csvEscape(row.password)}`,
    ),
  ].join("\n");

  return Response.json({
    created: created.length,
    skipped: skipped.length,
    errors,
    skippedRows: skipped,
    credentialsCsv,
  });
}

async function handleCreateAdmin(request: Request, env: Env) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  const user = await supabaseUser(request);
  if (!user || !token) return Response.json({ error: "Sign in as the master admin." }, { status: 401 });
  const profile = await loadCallerProfile(token, user.id);
  if (!profile || profile.role !== "master_admin" || profile.is_banned)
    return Response.json({ error: "Only the master admin can create admins." }, { status: 403 });
  if (!env.SUPABASE_SERVICE_ROLE_KEY)
    return Response.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required to create admins." },
      { status: 503 },
    );

  const body = (await request.json()) as {
    full_name?: string;
    email?: string;
    password?: string;
    role?: string;
  };
  const fullName = (body.full_name || "").trim();
  const email = (body.email || "").trim().toLowerCase();
  const role = body.role === "tadmin" ? "tadmin" : body.role === "padmin" ? "padmin" : "";
  if (!fullName || !email || !email.includes("@") || !role)
    return Response.json({ error: "full_name, email, and padmin or tadmin are required." }, { status: 400 });

  const password = (body.password || "").trim() || randomPassword();
  const createdUser = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    }),
  });
  const createdBody = (await createdUser.json()) as { id?: string; msg?: string };
  if (!createdUser.ok || !createdBody.id)
    return Response.json({ error: createdBody.msg || "Could not create admin account." }, { status: 400 });

  const profileInsert = await fetch(`${supabaseUrl}/rest/v1/profiles`, {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      id: createdBody.id,
      role,
      full_name: fullName,
      onboarding_completed: true,
      is_banned: false,
    }),
  });
  if (!profileInsert.ok)
    return Response.json({ error: "Account created but profile insert failed." }, { status: 500 });

  await fetch(`${supabaseUrl}/rest/v1/rpc/admin_record_admin_create`, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_user_id: createdBody.id, p_role: role }),
  });

  return Response.json({ id: createdBody.id, email, role, password });
}

function rewriteFlightPath(pathname: string) {
  const match = pathname.match(/^(.*)\/(__next\.[^/]+)\.__PAGE__\.txt$/);
  if (!match) return null;
  const token = match[2];
  const rest = token.slice("__next.".length).split(".");
  const folder = "__next." + rest[0] + (rest.length > 1 ? "/" + rest.slice(1).join("/") : "");
  return match[1] + "/" + folder + "/__PAGE__.txt";
}

export default {
  fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/click/")) return handleClick(request, env);
    if (url.pathname === "/api/admin/import-testers") return handleImportTesters(request, env);
    if (url.pathname === "/api/admin/status") return handleAdminStatus(request, env);
    if (url.pathname === "/api/admin/create-admin") return handleCreateAdmin(request, env);
    const flight = rewriteFlightPath(url.pathname);
    if (flight) {
      const next = new URL(request.url);
      next.pathname = flight;
      return fetch(new Request(next, request));
    }
    const school = env.SCHOOL.getByName("schoolar");
    return school.fetch(
      request as unknown as Parameters<typeof school.fetch>[0],
    );
  },
};
