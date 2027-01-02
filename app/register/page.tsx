"use client";
import { useValidation } from "../fields";
import { Brand } from "../workspace-nav";

import { useState } from "react";
import Link from "next/link";
import { googleLogin } from "../google";
import { rememberSignupRole, type SignupRole } from "../profile";
import { authCallbackUrl, supabase } from "../supabase";

export default function RegisterPage() {
  const [role, setRole] = useState<SignupRole | null>(null);
  const { field, validate, help } = useValidation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    if (!role) return;
    setBusy(true);
    setError("");
    setNotice("");
    rememberSignupRole(role);
    const { data, error: signError } = await supabase().auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { emailRedirectTo: authCallbackUrl() },
    });
    setBusy(false);
    if (signError) {
      setError(signError.message);
      return;
    }
    if (!data.session) {
      setNotice("Check your email to confirm the account, then continue.");
      return;
    }
    location.assign("/auth/callback");
  }

  async function google() {
    if (!role) return;
    rememberSignupRole(role);
    setBusy(true);
    setError("");
    const started = await googleLogin();
    if (!started) {
      setBusy(false);
      setError(
        "Google sign-in is currently unavailable. Use your email to continue.",
      );
    }
  }

  return (
    <main
      className="account-shell frame access river-entry"
      onInput={() => setError("")}
    >
      <Brand />

      <h1>
        Create an <em>account</em>
      </h1>
      {!role ? (
        <section className="account-card" key="role" data-direction="back">
          <h2>Who is this?</h2>
          <p>
            Choose how you will use Schoolar. You can finish the profile next.
          </p>
          <div className="choice-grid">
            <button
              type="button"
              className="btn dark"
              onClick={() => setRole("tutor")}
            >
              Tutor
            </button>
            <button
              type="button"
              className="btn mint"
              onClick={() => setRole("user")}
            >
              User (Tutoring)
            </button>
          </div>
        </section>
      ) : (
        <section
          className="account-card auth-flow"
          key="credentials"
          data-direction="forward"
        >
          <h2>{role === "tutor" ? "Tutor sign up" : "Student sign up"}</h2>
          <p>
            Use your email or Google. We’ll ask you to confirm your email if
            needed.
          </p>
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
          <button
            type="button"
            className="btn google-entry"
            disabled={busy}
            onClick={() => void google()}
          >
            <span aria-hidden>G</span>Continue with Google
          </button>
          <div className="or-email">or use email</div>
          <form noValidate onSubmit={(event) => void submit(event)}>
            <div className="entry-field">
              <label htmlFor="register-email">Email</label>
              <input
                {...field("email")}
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              {help("email")}
            </div>
            <div className="entry-field">
              <label htmlFor="register-password">Password</label>
              <input
                {...field("password")}
                id="register-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {help("password")}
            </div>
            <button className="btn dark" disabled={busy} type="submit">
              {busy ? "Please wait…" : "Create account"}
            </button>
          </form>
          <button
            type="button"
            className="text-action"
            onClick={() => setRole(null)}
          >
            Change account type
          </button>
        </section>
      )}
      <p>
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </main>
  );
}
