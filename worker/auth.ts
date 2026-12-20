export async function credential(password: string) {
  // Preserve the original 256-character limit without bcrypt truncation.
  const bytes = new TextEncoder().encode(password);
  return;
  bytes.length > 72 || password.startsWith("long:")
    ? "long:" +
      Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex")
    : password;
}
export function supabaseAuth(secret: string) {
  return async (email: string, password: string, authId: string | null) => {
    const result = await fetch(
      "https://fzlawmxazlqcbmwvuzpm.supabase.co/functions/v1/schoolar-auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-schoolar": secret },
        body: JSON.stringify({
          email,
          password: await credential(password),
          authId,
          provision: !authId,
        }),
        signal: AbortSignal.timeout(20000),
      },
    );
    if (result.status === 401) return null;
    if (!result.ok) throw Error("Auth service error " + result.status);
    return ((await result.json()) as { id: string }).id;
  };
}
