import type { Database } from "../server/service";
import { credential } from "./auth";

const base = "https://fzlawmxazlqcbmwvuzpm.supabase.co/auth/v1";
const origin = "https://schoolar.javazbek80.workers.dev/";
const headers = {
  apikey: "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n",
  "Content-Type": "application/json",
};
type Identity = {
  id: string;
  email: string;
  email_confirmed_at?: string;
  user_metadata?: { full_name?: string };
};
async function auth(
  path: string,
  data?: unknown,
  token?: string,
  method = "POST",
) {
  return fetch(base + path, {
    method,
    headers: {
      ...headers,
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
}
export async function emailAction(form: FormData, db: Database) {
  const action = form.get("action");
  const email = String(form.get("email") || "")
    .trim()
    .toLowerCase();
  const name = String(form.get("name") || "").trim();
  const password = String(form.get("password") || "");
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)
    return { error: "Enter a valid email." };
  const existing = db
    .prepare("select auth_id from users where email=?")
    .get(email);
  const redirect = "?redirect_to=" + encodeURIComponent(origin);
  const notice =
    action === "forgot"
      ? "If your account exists, check your inbox for a password reset link."
      : "If verification is needed, follow the link in your email.";
  let res: Response;
  if (action === "signup") {
    if (
      !name ||
      name.length > 60 ||
      password.length < 8 ||
      password.length > 256
    )
      return { error: "Enter your name and a password of 8–256 characters." };
    if (existing) return { notice };
    res = await auth("/signup" + redirect, {
      email,
      password: await credential(password),
      data: { full_name: name },
    });
  } else if (action === "resend") {
    res = await auth("/resend" + redirect, { email, type: "signup" });
  } else if (existing && !existing.auth_id) {
    // Legacy accounts have no Auth user yet. An email challenge establishes ownership.
    res = await auth("/otp" + redirect, { email, create_user: true });
  } else res = await auth("/recover" + redirect, { email });
  if (res.status === 429)
    return { error: "Email limit reached. Please try again later." };
  if (!res.ok)
    return {
      error: "Supabase could not send the email. Please try again later.",
    };
  return { notice };
}
export async function verifiedIdentity(form: FormData, db: Database) {
  const action = form.get("action");
  const reset = action === "reset";
  let token = String(form.get("access_token") || "");
  if (!reset && action !== "confirm") {
    const result =
      action === "google"
        ? await auth("/token?grant_type=pkce", {
            auth_code: form.get("code"),
            code_verifier: form.get("verifier"),
          })
        : await auth("/token?grant_type=password", {
            email: String(form.get("email")).trim().toLowerCase(),
            password: await credential(String(form.get("password") || "")),
          });
    if (!result.ok) {
      if (
        action === "login" &&
        ((await result.json().catch(() => null)) as { code?: string } | null)
          ?.code === "email_not_confirmed"
      )
        return "unverified";
      return null;
    }
    token = ((await result.json()) as { access_token: string }).access_token;
  }
  if (!token) return null;
  const check = await auth("/user", undefined, token, "GET");
  if (!check.ok) return null;
  const user = (await check.json()) as Identity;
  if (!user.email_confirmed_at || !user.email) return null;
  const email = user.email.toLowerCase();
  // Only resume a signup for the same address the browser submitted.
  if (
    action === "confirm" &&
    email !== String(form.get("email")).trim().toLowerCase()
  )
    return null;
  const account = db
    .prepare("select id,auth_id from users where email=?")
    .get(email);
  if (account?.auth_id && account.auth_id !== user.id) return null;
  if (reset) {
    const password = String(form.get("password") || "");
    if (password.length < 8 || password.length > 256) return null;
    const changed = await auth(
      "/user",
      { password: await credential(password) },
      token,
      "PUT",
    );
    if (!changed.ok) return null;
  }
  await auth("/logout?scope=" + (reset ? "global" : "local"), undefined, token);
  if (account) {
    if (reset || !account.auth_id)
      db.prepare("delete from sessions where uid=?").run(account.id);
    db.prepare(
      "update users set auth_id=?,salt=null,password=null where id=?",
    ).run(user.id, account.id);
    return { uid: Number(account.id), created: false };
  }
  const name =
    String(user.user_metadata?.full_name || "")
      .trim()
      .slice(0, 60) || email.split("@")[0];
  const uid = Number(
    db
      .prepare("insert into users(name,email,auth_id) values(?,?,?)")
      .run(name, email, user.id).lastInsertRowid,
  );
  return { uid, created: true };
}
