const authURL = "https://fzlawmxazlqcbmwvuzpm.supabase.co/auth/v1";
export async function googleLogin() {
  const settings = await fetch(authURL + "/settings", {
    headers: { apikey: "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n" },
  });
  if (!settings.ok || !(await settings.json()).external.google) return false;
  const verifier = crypto.randomUUID() + crypto.randomUUID();
  sessionStorage.setItem("schoolar-verifier", verifier);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  location.assign(
    authURL +
      "/authorize?" +
      new URLSearchParams({
        provider: "google",
        redirect_to: location.origin + "/auth/callback",
        code_challenge: challenge,
        code_challenge_method: "s256",
      }),
  );
  return true;
}
