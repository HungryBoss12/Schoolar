"use client";

import type { ReactNode } from "react";
import RoleGate from "./role-gate";
import WorkspaceNav from "./workspace-nav";
import { canAccessAdminSection, type AdminSection, type Profile } from "./profile";

export default function AdminGate({
  section,
  children,
}: {
  section: AdminSection;
  children: (profile: Profile) => ReactNode;
}) {
  return (
    <RoleGate allow="admin">
      {(profile) =>
        canAccessAdminSection(profile.role, section) ? (
          children(profile)
        ) : (
          <main className="account-shell frame">
            <WorkspaceNav role="admin" staffRole={profile.role} />
            <p className="account-kicker">Admin</p>
            <h1>
              Access <em>restricted</em>
            </h1>
            <p>This admin section is not available for your role.</p>
          </main>
        )
      }
    </RoleGate>
  );
}
