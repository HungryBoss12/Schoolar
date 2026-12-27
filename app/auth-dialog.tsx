import SchoolarLogo from "./brand/SchoolarLogo";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, MailCheck } from "lucide-react";
import { act } from "schoolar-api";
import { transitionView } from "./motion";
import { googleLogin } from "./google";
import type { State } from "./model";
import { clearReturn, saveReturn, type AuthStart } from "./entry";
import { useValidation } from "./fields";

const titles = {
  signup: "Sign up",
  login: "Log in",
  forgot: "Forgot password?",
  reset: "Choose a new password",
  verify: "Check your email",
  sent: "Check your email",
};
type Mode = keyof typeof titles;
type Result = {
  state?: State;
  notice?: string;
  error?: string;
  newAccount?: boolean;
  verificationRequired?: boolean;
};

export default function AuthDialog({
  start,
  finish,
}: {
  start: AuthStart;
  finish: (s: State, fresh: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(start.mode);
  const [email, setEmail] = useState(start.email ?? "");
  const [name, setName] = useState("");
  const [visible, reveal] = useState(false);
  const [notice, inform] = useState(start.notice ?? "");
  const [error, warn] = useState(start.error ?? "");
  const [loading, wait] = useState(!!start.exchange);
  const { field, validate, help, clear } = useValidation();
  const panel = useRef<HTMLDivElement>(null);
  const exchanged = useRef(false);
  const signup = mode === "signup",
    login = mode === "login",
    reset = mode === "reset";
  const inbox = mode === "verify" || mode === "sent";
  function switchTo(next: Mode) {
    clear();
    warn("");
    inform("");
    reveal(false);
    setMode(next);
  }
  function changeMode(next: Mode) {
    transitionView("auth-change", () => switchTo(next));
  }
  useEffect(() => {
    const root = panel.current!;
    const target = root.querySelector<HTMLElement>("input, h2[tabindex]");
    target?.focus({ preventScroll: true });
    root.closest("dialog")?.scrollTo(0, 0);
  }, [mode]);
  async function request(data: FormData) {
    const action = data.get("action");
    const address = String(data.get("email") || "")
      .trim()
      .toLowerCase();
    wait(true);
    warn("");
    inform("");
    try {
      const result: Result = await act(data);
      if (!panel.current) return;
      if (result.state) {
        if (result.state.user) clearReturn(result.state.user.email);
        finish(result.state, action === "signup" || !!result.newAccount);
      } else if (result.verificationRequired || result.notice) {
        saveReturn(start.intent, address, action === "forgot");
        setEmail(address);
        switchTo(action === "forgot" ? "sent" : "verify");
        if (action === "resend")
          inform("Check your inbox and spam folder for the latest link.");
      } else {
        warn(
          action === "confirm"
            ? "We couldn’t sign you in with this link. Log in with your email and password."
            : action === "google"
              ? "Google sign-in failed. Try again or use your email."
              : action === "reset"
                ? "This link may have expired. Request a new reset link."
                : result.error || "Please try again.",
        );
      }
    } catch {
      warn("Could not connect. Please try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!start.exchange || exchanged.current) return;
    exchanged.current = true;
    const data = new FormData();
    for (const [key, value] of Object.entries(start.exchange))
      data.set(key, value);
    void request(data);
  }, [start]);
  async function google() {
    wait(true);
    warn("");
    inform("");
    try {
      sessionStorage.setItem(
        "schoolar-google-return",
        JSON.stringify(start.intent),
      );
      if (await googleLogin()) return;
      warn(
        "Google sign-in is currently unavailable. Use your email to continue.",
      );
    } catch {
      warn("Unable to connect to Google. Please try again.");
    }
    try {
      sessionStorage.removeItem("schoolar-google-return");
    } catch {
      /* Storage may be disabled. */
    }
    wait(false);
  }
  return (
    <div className="auth-flow" ref={panel} aria-busy={loading}>
      {!inbox && <SchoolarLogo variant="mark" tone="light" size={40} />}
      {inbox && <MailCheck className="entry-icon" aria-hidden size={30} />}
      <h2 key={mode} id="dialog-title" tabIndex={inbox ? -1 : undefined}>
        {titles[mode]}
      </h2>
      {inbox ? (
        <p>
          {mode === "sent"
            ? "If an account matches "
            : "If verification is needed for "}
          <strong>{email}</strong>
          {mode === "sent"
            ? ", use the link in your inbox to reset your password."
            : ", open the link in your inbox to confirm your email."}
        </p>
      ) : (
        <p key={"hint-" + mode}>
          {signup
            ? "Use your email or Google. We’ll ask you to confirm your email if needed."
            : login
              ? "Continue with your Schoolar account."
              : reset
                ? "Use at least 8 characters for your new password."
                : "Enter your account email to request a reset link."}
        </p>
      )}
      {notice && (
        <p className="auth-note" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="auth-note" role="alert">
          {error}
        </p>
      )}
      {inbox ? (
        <div className="inbox-actions">
          <button
            type="button"
            disabled={loading}
            onClick={() => changeMode("login")}
          >
            Back to login
          </button>
          {mode === "verify" && (
            <button
              className="btn dark"
              disabled={loading}
              onClick={() => {
                const data = new FormData();
                data.set("action", "resend");
                data.set("email", email);
                void request(data);
              }}
            >
              {loading ? "Sending…" : "Resend verification email"}
            </button>
          )}
        </div>
      ) : (
        <>
          {(login || signup) && (
            <>
              <button
                type="button"
                disabled={loading}
                className="btn google-entry"
                onClick={google}
              >
                <span aria-hidden>G</span>Continue with Google
              </button>
              <div className="or-email">or use email</div>
            </>
          )}
          <form
            key={mode}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (loading || !validate(e.currentTarget)) return;
              const data = new FormData(e.currentTarget);
              data.set("action", mode);
              if (reset) data.set("access_token", start.recovery || "");
              void request(data);
            }}
          >
            {signup && (
              <div className="entry-field">
                <label htmlFor="entry-name">Full name</label>
                <input
                  {...field("name")}
                  required
                  maxLength={60}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {help("name")}
              </div>
            )}
            {!reset && (
              <div className="entry-field">
                <label htmlFor="entry-email">Email</label>
                <input
                  {...field("email")}
                  required
                  autoComplete="email"
                  inputMode="email"
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {help("email")}
              </div>
            )}
            {mode !== "forgot" && (
              <div className="entry-field">
                <div className="between">
                  <label htmlFor="entry-password">
                    {reset ? "New password" : "Password"}
                  </label>
                  {login && (
                    <button
                      className="text-action"
                      type="button"
                      onClick={() => changeMode("forgot")}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="password-field">
                  <input
                    {...field("password")}
                    required
                    type={visible ? "text" : "password"}
                    minLength={8}
                    maxLength={256}
                    autoComplete={login ? "current-password" : "new-password"}
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    aria-pressed={visible}
                    onClick={() => reveal(!visible)}
                  >
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                {help("password", signup ? "At least 8 characters" : null)}
              </div>
            )}
            {reset && error && (
              <button type="button" onClick={() => changeMode("forgot")}>
                Request another link
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              className="auth-switch"
              onClick={() => changeMode(login ? "signup" : "login")}
            >
              {login ? (
                <>
                  New to Schoolar? <b>Sign up</b>
                </>
              ) : signup ? (
                <>
                  Already have an account? <b>Log in</b>
                </>
              ) : (
                "Back to login"
              )}
            </button>
            <button disabled={loading} className="btn dark" type="submit">
              {loading
                ? "Please wait…"
                : mode === "forgot"
                  ? "Send reset link"
                  : reset
                    ? "Update password"
                    : signup
                      ? "Create account"
                      : "Log in"}
              <ArrowRight size={18} />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
