// Only the server Worker can provision users. It verifies legacy credentials
// before requesting migration. Supabase manages subsequent password checks.
Deno.serve(async (request) => {
  const base = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const headers = {
    apikey: key,
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
  };
  const call = (path: string, data: unknown) =>
    fetch(base + path, { method: "POST", headers, body: JSON.stringify(data) });
  const deny = () => new Response(null, { status: 403 });
  const secret = request.headers.get("x-schoolar");
  if (!secret || request.method !== "POST") return deny();
  const check = await call("/rest/v1/rpc/schoolar_worker_valid", { secret });
  if (!check.ok || (await check.json()) !== true) return deny();
  const { email, password, provision, authId } = await request.json();
  if (provision) {
    const created = await call("/auth/v1/admin/users", {
      email,
      password,
      email_confirm: true,
      app_metadata: { schoolar: true },
    });
    if (!created.ok && ![422, 409].includes(created.status))
      return new Response(null, { status: 502 });
    await created.body?.cancel();
  }
  const login = await call("/auth/v1/token?grant_type=password", {
    email,
    password,
  });
  if (!login.ok)
    return new Response(null, { status: login.status === 429 ? 429 : 401 });
  const { user, access_token } = await login.json();
  // The app uses an opaque HTTP-only session. Close this temporary Auth session.
  const logout = await fetch(base + "/auth/v1/logout?scope=local", {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + access_token },
  });
  if (!logout.ok) return new Response(null, { status: 502 });
  if (!user.app_metadata?.schoolar || (authId && user.id !== authId))
    return deny();
  return Response.json({ id: user.id });
});
