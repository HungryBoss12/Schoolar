"use client";
import { useRailBadge } from "../workspace-nav";
import { Metric, Empty, Skeleton } from "../river-ui";
import {
  ClipboardCheck,
  ArrowRight,
  CalendarDays,
  NotebookPen,
} from "lucide-react";

import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGate from "../role-gate";
import { listMyAttempts, sectionLabel, type AttemptSummary } from "../testing";

export default function TesterPage() {
  return (
    <RoleGate allow="tester">
      {(profile) => <TesterDashboard name={profile.full_name} />}
    </RoleGate>
  );
}

function TesterDashboard({ name }: { name: string | null }) {
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [ready, loaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void listMyAttempts()
      .then(setAttempts)
      .finally(() => loaded(true))
      .catch((cause: unknown) =>
        setError(
          cause instanceof Error ? cause.message : "Could not load attempts.",
        ),
      );
  }, []);

  const active = attempts.filter(
    (row) => row.status === "in_progress" || row.status === "paused",
  );
  const recent = attempts.filter(
    (row) => row.status === "submitted" || row.status === "force_ended",
  );

  useRailBadge("/tester/enter", active.length);
  return (
    <main className="account-shell frame overview">
      <p className="account-kicker">Tester · {name || "Dashboard"}</p>
      <h1>
        Testing <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!ready ? (
        <Skeleton />
      ) : (
        !error && (
          <>
            <section className="spotlight">
              <div>
                <h2>Enter a test code</h2>
                <p>
                  Use the code from your school to start an IELTS or SAT mock.
                </p>
              </div>
              <Link className="btn dark" href="/tester/enter">
                Do a test <ArrowRight size={17} />
              </Link>
            </section>
            <div className="admin-kpis">
              <Metric label="Active attempts" value={active.length} />
              <Metric
                label="Results"
                icon={ClipboardCheck}
                value={recent.length}
              />
              <Metric
                label="Total attempts"
                icon={NotebookPen}
                value={attempts.length}
              />
            </div>
            <div className="activity-grid">
              {" "}
              <section className="account-card">
                <h2>Active attempts</h2>
                {active.length === 0 ? (
                  <Empty>No test is in progress.</Empty>
                ) : (
                  active.map((row) => (
                    <p key={row.id} className="activity">
                      <CalendarDays size={20} />
                      {row.title} · {sectionLabel(row.current_section_key)} ·{" "}
                      {row.status}{" "}
                      <Link href={"/tester/exam?id=" + row.id}>Resume</Link>
                    </p>
                  ))
                )}
              </section>
              <section className="account-card">
                <h2>Recent scores</h2>
                {recent.length === 0 ? (
                  <Empty>No submitted results yet.</Empty>
                ) : (
                  recent.map((row) => (
                    <p key={row.id} className="activity">
                      <CalendarDays size={20} />
                      {row.title} · {row.total_score ?? "—"}{" "}
                      <Link href={"/tester/results?id=" + row.id}>Results</Link>
                    </p>
                  ))
                )}
              </section>
            </div>
          </>
        )
      )}
    </main>
  );
}
