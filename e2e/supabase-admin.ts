import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  requireEnv,
} from "./env";

type Json = Record<string, unknown>;

function serviceHeaders() {
  const key = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  return {
    apikey: key,
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
  };
}

async function parse(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export async function adminFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(SUPABASE_URL + path, {
    ...init,
    headers: { ...serviceHeaders(), ...(init.headers ?? {}) },
  });
  const body = await parse(res);
  return { res, body };
}

export async function findAuthUser(email: string) {
  const { res, body } = await adminFetch(
    "/auth/v1/admin/users?page=1&per_page=200&email=" + encodeURIComponent(email),
  );
  if (!res.ok) throw new Error("Could not list auth users.");
  const users = (body as { users?: Array<{ id: string; email?: string }> }).users ?? [];
  const match = users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
  if (match) return match;
  for (let page = 1; page <= 10; page++) {
    const listed = await adminFetch("/auth/v1/admin/users?page=" + page + "&per_page=200");
    if (!listed.res.ok) break;
    const rows = (listed.body as { users?: Array<{ id: string; email?: string }> }).users ?? [];
    const found = rows.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (found) return found;
    if (rows.length < 200) break;
  }
  return null;
}

export async function confirmEmail(email: string) {
  const user = await findAuthUser(email);
  if (!user) throw new Error("Signup user was not created: " + email);
  const { res } = await adminFetch("/auth/v1/admin/users/" + user.id, {
    method: "PUT",
    body: JSON.stringify({ email_confirm: true }),
  });
  if (!res.ok) throw new Error("Could not confirm " + email);
  return user.id;
}

export async function createConfirmedUser(email: string, password: string) {
  const { res, body } = await adminFetch("/auth/v1/admin/users", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
    }),
  });
  const id = (body as { id?: string } | null)?.id;
  if (!res.ok || !id) throw new Error("Could not create " + email);
  return id;
}

export async function deleteAuthUser(id: string) {
  await adminFetch("/auth/v1/admin/users/" + id, { method: "DELETE" });
}

export async function rest(path: string, init: RequestInit = {}) {
  return adminFetch("/rest/v1/" + path, {
    ...init,
    headers: {
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
}

export async function upsertProfile(row: Json) {
  const { res, body } = await rest("profiles", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error("Could not upsert profile: " + JSON.stringify(body));
}

export async function passwordLogin(email: string, password: string) {
  const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const body = (await res.json()) as { access_token?: string; user?: { id: string } };
  if (!res.ok || !body.access_token || !body.user)
    throw new Error("Could not log in " + email);
  return { token: body.access_token, userId: body.user.id };
}

export async function rpcAs(token: string, name: string, args: Json = {}) {
  const res = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const body = await parse(res);
  return { res, body };
}

export async function listStorage(bucket: string, prefix: string) {
  const { res, body } = await adminFetch("/storage/v1/object/list/" + bucket, {
    method: "POST",
    body: JSON.stringify({ prefix, limit: 100 }),
  });
  if (!res.ok) return [] as string[];
  return ((body as Array<{ name: string }>) ?? []).map((row) => prefix + "/" + row.name);
}

export async function removeStorage(bucket: string, paths: string[]) {
  if (!paths.length) return;
  await adminFetch("/storage/v1/object/" + bucket, {
    method: "DELETE",
    body: JSON.stringify({ prefixes: paths }),
  });
}
