"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import RoleGate from "../role-gate";
import Workspace from "../workspace-nav";
import { Skeleton } from "../river-ui";
import "./master.css";

const Master = dynamic(() => import("./_master/shell"), {
  loading: () => <Skeleton />,
});

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RoleGate allow="admin">
      {(profile) =>
        profile.role === "master_admin" ? (
          <Master profile={profile} />
        ) : (
          <Workspace>{children}</Workspace>
        )
      }
    </RoleGate>
  );
}
