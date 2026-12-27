"use client";

import SchoolarLogo from "../../brand/SchoolarLogo";
import { useEffect, useState } from "react";
import { loadSessionProfile, routeForProfile } from "../../profile";
import { supabase } from "../../supabase";

export default function AuthCallbackPage() {
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      const params = new URLSearchParams(location.search);
      const code = params.get("code");
      if (code) {
        const { error: exchangeError } = await supabase().auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setError("This sign-in link is invalid or has expired. Log in to continue.");
          return;
        }
      }
      try {
        const session = await loadSessionProfile();
        if (!session.profile) {
          setError("Confirm your email, then log in to continue.");
          return;
        }
        const target = routeForProfile(session.profile);
        location.replace(target.kind === "login" ? "/login" : target.href);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not finish signing in.");
      }
    })();
  }, []);

  return (
    <main className="account-shell frame">
      <SchoolarLogo tone="light" size={42} />
      <h1>Signing you in</h1>
      {error ? <p role="alert">{error}</p> : <p>Checking your Schoolar account…</p>}
    </main>
  );
}
