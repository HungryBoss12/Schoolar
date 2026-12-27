"use client";
import { useRailBadge } from "../workspace-nav";
import { Metric, Skeleton, Avatar } from "../river-ui";
import {
  Clock3,
  ClipboardCheck,
  CalendarDays,
  Users,
  GraduationCap,
  Inbox,
  School,
} from "lucide-react";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminGate from "../admin-gate";
import {
  inboxErrorMessage,
  loadDashboard,
  type DashboardData,
} from "../admin-inbox";
import type { Profile } from "../profile";

export default function AdminPage() {
  return (
    <AdminGate section="dashboard">
      {(profile) => <Dashboard profile={profile} />}
    </AdminGate>
  );
}

function metric(
  data: DashboardData | null,
  failed: boolean,
  key: keyof Omit<DashboardData, "audit">,
) {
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

  useRailBadge("/admin/inbox", tutoring ? data?.pending_inbox : null);
  return (
    <main className="account-shell frame overview">
      <p className="account-kicker">Admin</p>
      <h1>
        What needs <em>action today</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!data && !failed ? (
        <Skeleton />
      ) : (
        <div className="admin-kpis">
          {tutoring && (
            <>
              <Metric
                icon={Inbox}
                label="Pending Inbox"
                value={metric(data, failed, "pending_inbox")}
              />
              <Metric
                icon={Users}
                label="Users"
                value={metric(data, failed, "users")}
              />
              <Metric
                icon={GraduationCap}
                label="Confirmed tutors"
                value={metric(data, failed, "confirmed_tutors")}
              />
            </>
          )}
          {testing && (
            <>
              <Metric
                icon={School}
                label="Testers"
                value={metric(data, failed, "testers")}
              />
              <Metric
                icon={Clock3}
                label="Live sittings"
                value={metric(data, failed, "live_sittings")}
              />
            </>
          )}

          {tutoring && (
            <Metric
              icon={CalendarDays}
              label="Recent bookings"
              value={metric(data, failed, "recent_bookings")}
            />
          )}
          {testing && (
            <Metric
              icon={ClipboardCheck}
              label="Recent attempts"
              value={metric(data, failed, "recent_attempts")}
            />
          )}
        </div>
      )}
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
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Data table"
          >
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
                    <td>
                      <span className="audit-name">
                        <Avatar name={row.action.replaceAll("_", " ")} />
                        {row.action.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>{row.target_user_id || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
