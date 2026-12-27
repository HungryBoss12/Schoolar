"use client";
import SchoolarLogo from "./brand/SchoolarLogo";
import { SetIdentity } from "./workspace-nav";
import { Skeleton } from "./river-ui";

import { useContext, useEffect, useState, type ReactNode } from "react";
import {
  loadSessionProfile,
  routeForProfile,
  type Profile,
  type RouteTarget,
} from "./profile";

export default function RoleGate({
  allow,
  children,
}: {
  allow: RouteTarget["kind"] | RouteTarget["kind"][];
  children: (profile: Profile) => ReactNode;
}) {
  const setIdentity = useContext(SetIdentity);
  const allowed = Array.isArray(allow) ? allow : [allow];
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const session = await loadSessionProfile();
        if (cancelled) return;
        if (!session.user || !session.profile) {
          location.replace("/login");
          return;
        }
        const target = routeForProfile(session.profile);
        if (!allowed.includes(target.kind)) {
          location.replace(target.kind === "login" ? "/login" : target.href);
          return;
        }
        if (session.profile.is_banned && allowed.includes("tester")) {
          setError("This account is banned from testing.");
          return;
        }
        setIdentity(session.profile);
        setProfile(session.profile);
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your account.",
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allowed.join("|")]);

  if (error)
    return (
      <main className="account-shell frame">
        <p role="alert">{error}</p>
      </main>
    );
  if (!profile)
    return (
      <main className="account-shell frame">
        <SchoolarLogo tone="mono" variant="mark" size="lg" />
        <Skeleton />
      </main>
    );
  return <>{children(profile)}</>;
}
