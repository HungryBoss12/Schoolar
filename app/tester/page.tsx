"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGate from "../role-gate";
import WorkspaceNav from "../workspace-nav";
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
  const [error, setError] = useState("");

  useEffect(() => {
    void listMyAttempts()
      .then(setAttempts)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Could not load attempts."),
      );
  }, []);

  const active = attempts.filter((row) => row.status === "in_progress" || row.status === "paused");
  const recent = attempts.filter((row) => row.status === "submitted" || row.status === "force_ended");

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="tester" />
      <p className="account-kicker">Tester</p>
      <h1>
        Testing <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        <h2>Enter a test code</h2>
        <p>{name || "Your tester account"} can sit a live IELTS or SAT mock.</p>
        <Link className="btn dark" href="/tester/enter">
          Do a test
        </Link>
      </section>
      <section className="account-card">
        <h2>Active attempts</h2>
        {active.length === 0 ? (
          <p>No test is in progress.</p>
        ) : (
          active.map((row) => (
            <p key={row.id}>
              {row.title} · {sectionLabel(row.current_section_key)} · {row.status}{" "}
              <Link href={"/tester/exam?id=" + row.id}>Resume</Link>
            </p>
          ))
        )}
      </section>
      <section className="account-card">
        <h2>Recent scores</h2>
        {recent.length === 0 ? (
          <p>No submitted results yet.</p>
        ) : (
          recent.map((row) => (
            <p key={row.id}>
              {row.title} · {row.total_score ?? "—"}{" "}
              <Link href={"/tester/results?id=" + row.id}>Results</Link>
            </p>
          ))
        )}
      </section>
    </main>
  );
}
