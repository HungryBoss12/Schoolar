"use client";

import { useEffect, useState } from "react";
import SatResults from "../sat-results";
import Link from "next/link";
import RoleGate from "../../role-gate";
import {
  getAttemptSession,
  sectionLabel,
  testingErrorMessage,
  type AttemptSession,
} from "../../testing";

export default function TesterResultsPage() {
  return <RoleGate allow="tester">{() => <ResultsPanel />}</RoleGate>;
}

function isScoreRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scoreText(value: unknown) {
  if (!isScoreRecord(value)) return "—";
  if (value.status === "pending_review") return "Pending review";
  if (typeof value.raw === "number" && typeof value.total === "number")
    return `${value.raw} / ${value.total}`;
  if (typeof value.correct === "number" && typeof value.total === "number")
    return `${value.correct} / ${value.total}`;
  return "—";
}

function ResultsPanel() {
  const attemptId =
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("id") || "";
  const [session, setSession] = useState<AttemptSession | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!attemptId) {
      setError("Missing attempt id.");
      return;
    }
    void getAttemptSession(attemptId)
      .then(setSession)
      .catch((cause: unknown) => setError(testingErrorMessage(cause)));
  }, [attemptId]);

  if (
    session?.test.type === "sat" &&
    ["submitted", "force_ended"].includes(session.status)
  )
    return <SatResults session={session} />;
  return (
    <main className="account-shell frame">
      <p className="account-kicker">Tester</p>
      <h1>
        Test <em>results</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!session && !error && <p>Loading results…</p>}
      {session && (
        <section className="account-card">
          <h2>{session.test.title}</h2>
          <p>
            {session.status.replaceAll("_", " ")} · Total:{" "}
            {session.total_score ?? "—"}
          </p>
          {Object.entries(session.section_scores).map(([key, value]) => (
            <p key={key}>
              {sectionLabel(key)} · {scoreText(value)}
            </p>
          ))}
          <Link href="/tester">Back to dashboard</Link>
        </section>
      )}
    </main>
  );
}
