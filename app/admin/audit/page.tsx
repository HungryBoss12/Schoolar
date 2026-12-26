"use client";

import { useEffect, useState } from "react";
import AdminGate from "../../admin-gate";
import WorkspaceNav from "../../workspace-nav";
import { hierarchyErrorMessage, listAuditLogs, type AuditRow } from "../../admin-hierarchy";
import type { Profile } from "../../profile";

export default function AdminAuditPage() {
  return <AdminGate section="audit">{(profile) => <AuditPanel profile={profile} />}</AdminGate>;
}

function AuditPanel({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void listAuditLogs()
      .then(setRows)
      .catch((cause: unknown) => setError(hierarchyErrorMessage(cause)));
  }, []);

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="admin" staffRole={profile.role} />
      <p className="account-kicker">Admin</p>
      <h1>
        Audit <em>logs</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        {rows.length === 0 ? (
          <p>No audit entries yet.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Target</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{new Date(row.created_at).toLocaleString()}</td>
                  <td>{row.action}</td>
                  <td>{row.target_user_id || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
