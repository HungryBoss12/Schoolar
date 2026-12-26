// First-use preferences and drafts are local to this browser, never permissions.
export function readLocal<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
export function writeLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export type Choice = "student" | "tutor" | "skip";
type Progress = { choice?: Choice; visited?: boolean; dismissed?: boolean };
const progressKey = (id: number) => "schoolar:onboarding:v1:" + id;
export const progress = (id: number) =>
  readLocal<Progress>(progressKey(id)) ?? {};
export function remember(id: number, patch: Progress) {
  writeLocal(progressKey(id), { ...progress(id), ...patch });
}

export type Intent =
  | { kind: "save"; id: number; origin: "home" | "tutors" }
  | { kind: "book"; id: number; start: number }
  | { kind: "teach" | "mocks" | "account" | "home" | "tutors" };
export type AuthStart = {
  mode: "login" | "signup" | "reset";
  intent: Intent;
  email?: string;
  notice?: string;
  error?: string;
  exchange?:
    | { action: "google"; code: string; verifier: string }
    | { action: "confirm"; access_token: string; email: string };
  recovery?: string;
};

const emailKey = (reset: boolean) =>
  reset ? "schoolar:recovery" : "schoolar:confirmation";
type ReturnTo = { intent: Intent; email: string; expires: number };
export function saveReturn(intent: Intent, email: string, reset: boolean) {
  writeLocal(emailKey(reset), { intent, email, expires: Date.now() + 3600000 });
}
export function clearReturn(email: string) {
  for (const reset of [false, true]) {
    const key = emailKey(reset);
    if (readLocal<ReturnTo>(key)?.email === email) writeLocal(key, null);
  }
}

export function consumeCallback(): AuthStart | null {
  const hash = new URLSearchParams(location.hash.slice(1));
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const token = hash.get("access_token");
  if (
    !code &&
    !hash.has("access_token") &&
    !hash.has("error") &&
    !params.has("error")
  )
    return null;
  history.replaceState(null, "", location.pathname);
  const base: AuthStart = { mode: "login", intent: { kind: "account" } };
  if (code || params.has("error")) {
    try {
      const verifier = sessionStorage.getItem("schoolar-verifier");
      const target = sessionStorage.getItem("schoolar-google-return");
      sessionStorage.removeItem("schoolar-verifier");
      sessionStorage.removeItem("schoolar-google-return");
      if (target) base.intent = JSON.parse(target);
      if (code && verifier)
        return { ...base, exchange: { action: "google", code, verifier } };
    } catch {
      // Offer password login if storage was cleared during the redirect.
    }
  }
  const type = hash.get("type");
  const reset = type === "recovery" || type === "magiclink";
  const saved = readLocal<ReturnTo>(emailKey(reset));
  if (
    saved &&
    saved.expires > Date.now() &&
    token &&
    (reset || type === "signup")
  ) {
    base.intent = saved.intent;
    base.email = saved.email;
  }
  if (token && reset) return { ...base, mode: "reset", recovery: token };
  if (token && type === "signup") {
    if (base.email)
      return {
        ...base,
        exchange: { action: "confirm", access_token: token, email: base.email },
      };
    return { ...base, notice: "Email confirmed. Log in to continue." };
  }
  return {
    ...base,
    error:
      "The link expired or sign-in was canceled. Try again or request a new link.",
  };
}
