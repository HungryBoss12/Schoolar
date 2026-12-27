"use client";

import { useEffect, useRef, useState } from "react";
import RoleGate from "../../role-gate";
import IeltsRunner from "../ielts-runner";
import SatRunner from "../sat-runner";
import {
  advanceOrSubmitSection,
  formatRemaining,
  getAttemptSession,
  readSectionAnswers,
  saveAttemptAnswers,
  sectionLabel,
  testingErrorMessage,
  type AttemptSession,
  type SectionAnswers,
} from "../../testing";

export default function TesterExamPage() {
  return <RoleGate allow="tester">{() => <ExamShell />}</RoleGate>;
}

function ExamShell() {
  const attemptId =
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("id") || "";
  const [session, setSession] = useState<AttemptSession | null>(null);
  const [answers, setAnswers] = useState<SectionAnswers>({
    responses: {},
    flags: {},
  });
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState("");
  const advancing = useRef(false);
  const saveTimer = useRef<number>(0);
  const sectionKeyRef = useRef<string | null>(null);
  sectionKeyRef.current = session?.current_section_key ?? null;

  const frozen =
    !session ||
    session.status !== "in_progress" ||
    session.sitting_status !== "live";

  useEffect(() => {
    if (!attemptId) {
      setError("Missing attempt id.");
      return;
    }
    void getAttemptSession(attemptId)
      .then((next) => {
        if (next.status === "submitted" || next.status === "force_ended") {
          location.replace("/tester/results?id=" + next.attempt_id);
          return;
        }
        setSession(next);
        if (next.current_section_key)
          setAnswers(
            readSectionAnswers(next.answers, next.current_section_key),
          );
      })
      .catch((cause: unknown) => setError(testingErrorMessage(cause)));
  }, [attemptId]);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!attemptId) return;
    const poll = window.setInterval(() => {
      void getAttemptSession(attemptId)
        .then((next) => {
          if (next.status === "submitted" || next.status === "force_ended") {
            location.replace("/tester/results?id=" + next.attempt_id);
            return;
          }
          setSession(next);
        })
        .catch((cause: unknown) => setError(testingErrorMessage(cause)));
    }, 4000);
    return () => window.clearInterval(poll);
  }, [attemptId]);

  useEffect(() => {
    if (!session?.current_section_key || frozen) return;
    const sectionKey = session.current_section_key;
    if (!sectionKey) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      if (advancing.current || sectionKeyRef.current !== sectionKey) return;
      void saveAttemptAnswers(session.attempt_id, sectionKey, answers)
        .then(() => setSaveState("Saved"))
        .catch((cause: unknown) => {
          if (advancing.current || sectionKeyRef.current !== sectionKey) return;
          setSaveState("");
          setError(testingErrorMessage(cause));
        });
    }, 500);
    return () => window.clearTimeout(saveTimer.current);
  }, [answers, frozen, session]);

  async function advance() {
    if (!session?.current_section_key || advancing.current) return;
    advancing.current = true;
    window.clearTimeout(saveTimer.current);
    setError("");
    try {
      if (!frozen)
        await saveAttemptAnswers(
          session.attempt_id,
          session.current_section_key,
          answers,
        );
      const next = await advanceOrSubmitSection(
        session.attempt_id,
        session.current_section_key,
      );
      if (next.status === "submitted" || next.status === "force_ended") {
        location.assign("/tester/results?id=" + next.attempt_id);
        return;
      }
      setSession(next);
      if (next.current_section_key)
        setAnswers(readSectionAnswers(next.answers, next.current_section_key));
    } catch (cause) {
      setError(testingErrorMessage(cause));
    } finally {
      advancing.current = false;
    }
  }

  useEffect(() => {
    if (!session?.section_ends_at || frozen) return;
    if (new Date(session.section_ends_at).getTime() > now) return;
    void advance();
  }, [frozen, now, session]);

  if (error && !session)
    return (
      <main className="account-shell frame">
        <p role="alert">{error}</p>
      </main>
    );
  if (!session)
    return (
      <main className="account-shell frame">
        <p>Loading your test…</p>
      </main>
    );

  const banner =
    session.sitting_status === "paused" || session.status === "paused"
      ? "This sitting is paused. Your answers are saved. Wait for the invigilator to resume."
      : session.sitting_status === "ended" || session.status === "force_ended"
        ? "This sitting has ended. Your answers are saved."
        : "";

  return (
    <main className="account-shell frame exam-shell">
      <header className="exam-top">
        <div>
          <p className="account-kicker">{session.test.type.toUpperCase()}</p>
          <h1>
            {session.test.title}{" "}
            <em>{sectionLabel(session.current_section_key)}</em>
          </h1>
        </div>
        <p className="exam-timer" aria-live="polite">
          {session.sitting_status === "paused" || session.status === "paused"
            ? "Paused"
            : formatRemaining(session.section_ends_at, now)}
        </p>
      </header>
      {banner && (
        <p className="exam-banner" role="status">
          {banner}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {!banner && <p role="status">{saveState}</p>}
      <section
        className="account-card"
        key={session.current_section_key}
        data-direction="forward"
      >
        {!session.section ? (
          <p>This section is not available.</p>
        ) : session.test.type === "ielts" ? (
          <IeltsRunner
            section={session.section}
            answers={answers}
            disabled={frozen}
            onChange={setAnswers}
          />
        ) : (
          <SatRunner
            section={session.section}
            answers={answers}
            disabled={frozen}
            onChange={setAnswers}
          />
        )}
        <button
          type="button"
          className="btn dark"
          disabled={frozen}
          onClick={() => void advance()}
        >
          {session.current_section_key === "writing" ||
          session.current_section_key === "math_m2"
            ? "Submit test"
            : "Submit section"}
        </button>
      </section>
    </main>
  );
}
