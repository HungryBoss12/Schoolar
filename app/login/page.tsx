"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { googleLogin } from "../google";
import { loadSessionProfile, routeForProfile } from "../profile";
import { supabase } from "../supabase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const session = await loadSessionProfile();
      if (!session.profile) return;
      const target = routeForProfile(session.profile);
      if (target.kind !== "login") location.replace(target.href);
    })();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: signError } = await supabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signError) {
      setBusy(false);
      setError(
        signError.message.toLowerCase().includes("confirm")
          ? "Confirm your email before logging in."
          : "Could not log in with that email and password.",
      );
      return;
    }
    location.assign("/auth/callback");
  }

  async function google() {
    setBusy(true);
    setError("");
    const started = await googleLogin();
    if (!started) {
      setBusy(false);
      setError("Google sign-in is currently unavailable. Use your email to continue.");
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Schoolar</p>
      <h1>
        Welcome <em>back</em>
      </h1>
      <section className="account-card auth-flow">
        <h2>Log in</h2>
        <p>Continue with your Schoolar account.</p>
        {error && (
          <p className="auth-note" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn google-entry" disabled={busy} onClick={() => void google()}>
          <span aria-hidden>G</span>Continue with Google
        </button>
        <div className="or-email">or use email</div>
        <form onSubmit={(event) => void submit(event)}>
          <div className="entry-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="entry-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              minLength={8}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button className="btn dark" disabled={busy} type="submit">
            {busy ? "Please wait…" : "Log in"}
          </button>
        </form>
      </section>
      <p>
        New to Schoolar? <Link href="/register">Sign up</Link>
      </p>
    </main>
  );
}
