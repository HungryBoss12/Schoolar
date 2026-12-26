"use client";

import Link from "next/link";
import { adminRoleLabel, isAdminRole, type Role } from "./profile";

export default function WorkspaceNav({
  role,
  staffRole,
}: {
  role: "student" | "tutor" | "tester" | "admin";
  staffRole?: Role;
}) {
  const adminLinks =
    staffRole === "padmin"
      ? [
          ["/admin", "Dashboard"],
          ["/admin/inbox", "Inbox"],
          ["/admin/users", "Users & Tutors"],
          ["/admin/settings", "Cooldown setting"],
        ]
      : staffRole === "tadmin"
        ? [
            ["/admin", "Dashboard"],
            ["/admin/tests", "Tests"],
            ["/admin/control", "Test control"],
            ["/admin/stats", "Stats"],
            ["/admin/users", "Testers"],
          ]
        : [
            ["/admin", "Dashboard"],
            ["/admin/admins", "Admins"],
            ["/admin/inbox", "Inbox"],
            ["/admin/users", "Users & Tutors"],
            ["/admin/users?tab=testers", "Testers"],
            ["/admin/tests", "Tests"],
            ["/admin/control", "Test control"],
            ["/admin/stats", "Stats"],
            ["/admin/settings", "Settings / API"],
            ["/admin/audit", "Audit logs"],
          ];
  const links =
    role === "student"
      ? [
          ["/student", "Dashboard"],
          ["/student/tutors", "Tutors"],
          ["/student/schedules", "Schedules"],
          ["/student/chat", "Chat"],
          ["/student/profile", "Profile"],
        ]
      : role === "tester"
        ? [
            ["/tester", "Dashboard"],
            ["/tester/enter", "Enter code"],
            ["/tester/profile", "Profile"],
          ]
        : role === "admin"
          ? adminLinks
          : [
              ["/tutor", "Dashboard"],
              ["/tutor/schedule", "Schedule"],
              ["/tutor/chats", "Chats"],
              ["/tutor/profile", "Profile"],
            ];
  const label =
    role === "student" ? "Student" : role === "tester" ? "Tester" : role === "admin" ? "Admin" : "Tutor";
  return (
    <nav className="workspace-nav" aria-label={label}>
      {role === "admin" && staffRole && isAdminRole(staffRole) && (
        <span className="admin-badge">{adminRoleLabel(staffRole)}</span>
      )}
      {links.map(([href, name]) => (
        <Link key={href} href={href}>
          {name}
        </Link>
      ))}
    </nav>
  );
}
