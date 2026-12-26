"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminGate from "../admin-gate";
import WorkspaceNav from "../workspace-nav";
import { inboxErrorMessage, loadDashboard, type DashboardData } from "../admin-inbox";
import type { Profile } from "../profile";

export default function AdminPage() {
  return <AdminGate section="dashboard">{(profile) => <Dashboard profile={profile} />}</AdminGate>;
}

function metric(data: DashboardData | null, failed: boolean, key: keyof Omit<DashboardData, "audit">) {
  if (!data) return failed ? "—" : "…";
  const value = data[key];
  return value == null ? "—" : String(value);
}

function Dashboard({ profile }: { profile: Profile }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const tutoring = profile.role !== "tadmin";
  const testing = profile.role !== "padmin";

  useEffect(() => {
    void loadDashboard()
      .then((value) => {
        setData(value);
        setFailed(false);
      })
      .catch((cause: unknown) => {
        setFailed(true);
        setError(inboxErrorMessage(cause));
      });
  }, []);

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="admin" staffRole={profile.role} />
      <p className="account-kicker">Admin</p>
      <h1>
        What needs <em>action today</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <div className="admin-kpis">
        {tutoring && (
          <>
            <div className="admin-kpi">
              Pending Inbox
              <strong>{metric(data, failed, "pending_inbox")}</strong>
            </div>
            <div className="admin-kpi">
              Users
              <strong>{metric(data, failed, "users")}</strong>
            </div>
            <div className="admin-kpi">
              Confirmed tutors
              <strong>{metric(data, failed, "confirmed_tutors")}</strong>
            </div>
          </>
        )}
        {testing && (
          <>
            <div className="admin-kpi">
              Testers
              <strong>{metric(data, failed, "testers")}</strong>
            </div>
            <div className="admin-kpi">
              Live sittings
              <strong>{metric(data, failed, "live_sittings")}</strong>
            </div>
          </>
        )}
      </div>
      <div className="admin-kpis">
        {tutoring && (
          <div className="admin-kpi">
            Recent bookings
            <strong>{metric(data, failed, "recent_bookings")}</strong>
          </div>
        )}
        {testing && (
          <div className="admin-kpi">
            Recent attempts
            <strong>{metric(data, failed, "recent_attempts")}</strong>
          </div>
        )}
      </div>
      <section className="account-card">
        <h2>Quick links</h2>
        <div className="admin-actions">
          {tutoring && (
            <Link className="btn" href="/admin/inbox">
              Inbox
            </Link>
          )}
          {tutoring && (
            <Link className="btn" href="/admin/users">
              Users & Tutors
            </Link>
          )}
          {testing && (
            <Link className="btn" href="/admin/users?tab=testers">
              Testers
            </Link>
          )}
          {testing && (
            <Link className="btn" href="/admin/tests">
              Tests
            </Link>
          )}
          {testing && (
            <Link className="btn" href="/admin/control">
              Test control
            </Link>
          )}
          {tutoring && (
            <Link className="btn" href="/admin/settings">
              {profile.role === "padmin" ? "Cooldown setting" : "Settings"}
            </Link>
          )}
          {testing && (
            <Link className="btn" href="/admin/stats">
              Stats
            </Link>
          )}
        </div>
      </section>
      <section className="account-card">
        <h2>Recent audit</h2>
        {!data ? (
          <p>{failed ? "Audit feed unavailable." : "Loading audit feed."}</p>
        ) : data.audit.length === 0 ? (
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
              {data.audit.map((row) => (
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
