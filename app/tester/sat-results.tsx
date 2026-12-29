"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calculator,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
} from "lucide-react";
import {
  readSectionAnswers,
  sectionLabel,
  parsePayload,
  type AttemptSession,
  type SectionKey,
} from "../testing";
import { Fill } from "../motion-ui";
import { Selection } from "../metal";
import SatRunner, { type Graded } from "./sat-runner";

function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function score(session: AttemptSession, key: SectionKey) {
  const item = session.section_scores[key];
  const s = record(item) ? item : {};
  const correct = s.correct ?? s.raw,
    total = s.total;
  const result =
    typeof correct === "number" &&
    typeof total === "number" &&
    total > 0 &&
    correct >= 0 &&
    correct <= total
      ? { correct, total }
      : null;
  // Only server-graded rows can unlock review. Never query test_answer_keys.
  const rows: Graded[] = [];
  const payload = parsePayload(s);
  if (Array.isArray(s.questions))
    for (const row of s.questions) {
      if (
        !record(row) ||
        typeof row.correct_answer !== "string" ||
        typeof row.is_correct !== "boolean"
      )
        continue;
      const question = payload.questions.find((q) => q.id === row.id);
      if (!question) continue;
      const text = (v: unknown) => (typeof v === "string" ? v : undefined);
      rows.push({
        ...question,
        is_correct: row.is_correct,
        correct_answer: row.correct_answer,
        rationale: text(row.rationale) ?? text(row.explanation),
        domain: text(row.domain),
        difficulty: text(row.difficulty),
      });
    }
  return {
    key,
    result,
    answers: readSectionAnswers(session.answers, key),
    section: {
      id: session.attempt_id + key,
      section_key: key,
      order_index: 0,
      duration_seconds: 0,
      payload,
    },
    rows:
      result &&
      rows.length === result.total &&
      payload.questions.length === rows.length
        ? rows
        : [],
  };
}
type Module = ReturnType<typeof score>;
function sum(items: Module[]) {
  if (items.some((m) => !m.result)) return null;
  return items.reduce(
    (a, m) => ({
      correct: a.correct + m.result!.correct,
      total: a.total + m.result!.total,
    }),
    { correct: 0, total: 0 },
  );
}
function fraction(s: Module["result"]) {
  return s ? s.correct + " / " + s.total : "—";
}
function Meter({ s }: { s: Module["result"] }) {
  if (!s) return <p>Score unavailable</p>;
  const percent = Math.round((s.correct / s.total) * 100);
  return (
    <>
      <div className="sr-score">
        <strong>{fraction(s)}</strong>
        <span>{percent}%</span>
      </div>
      <div className="sr-track">
        <Fill fraction={percent / 100} />
      </div>
    </>
  );
}
const keys: SectionKey[] = ["ebrw_m1", "ebrw_m2", "math_m1", "math_m2"];
export default function SatResults({ session }: { session: AttemptSession }) {
  const [part, select] = useState(0),
    [filter, change] = useState("All");
  const [view, show] = useState<{ m: Module; i: number } | null>(null);
  const modules = keys.map((k) => score(session, k));
  const groups = [modules.slice(0, 2), modules.slice(2)];
  const selected = groups[part];
  const list = selected
    .flatMap((m) => m.rows.map((q, i) => ({ q, i, m })))
    .filter(
      ({ q, m }) =>
        filter === "All" ||
        (filter === "Flagged"
          ? m.answers.flags[q.id]
          : q.is_correct === (filter === "Correct")),
    );
  if (view)
    return (
      <SatRunner
        section={view.m.section}
        answers={view.m.answers}
        review={{ rows: view.m.rows, start: view.i, close: () => show(null) }}
      />
    );
  return (
    <main className="frame account-shell">
      <div className="sr-report">
        <div className="sr-title">
          <div>
            <p className="account-kicker">Digital SAT</p>
            <h1>
              Test <em>results</em>
            </h1>
          </div>
          <Link href="/tester">
            <ArrowLeft size={17} />
            Back to dashboard
          </Link>
        </div>
        <section className="sr-overall">
          <div>
            <div className="sr-meta">
              <strong>
                {session.status === "submitted"
                  ? "Submitted"
                  : "Ended by admin"}
              </strong>
              {session.submitted_at &&
                new Date(session.submitted_at).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                  timeZoneName: "short",
                })}
            </div>
            <h2>{session.test.title}</h2>
          </div>
          <div>
            <small>Total correct</small>
            <Meter s={sum(modules)} />
          </div>
        </section>
        <div className="sr-switch">
          {["EBRW", "Math"].map((label, i) => (
            <button
              key={label}
              aria-pressed={part === i}
              onClick={() => {
                select(i);
                change("All");
              }}
            >
              {part === i && <Selection id="score-part" />}
              {i ? <Calculator /> : <BookOpen />}
              <span>
                {label} · {fraction(sum(groups[i]))} correct
              </span>
            </button>
          ))}
        </div>
        <div className="sr-modules">
          {modules.map((m) => (
            <section data-active={selected.includes(m)} key={m.key}>
              <small>{sectionLabel(m.key)}</small>
              <Meter s={m.result} />
            </section>
          ))}
        </div>
        <h2>{part ? "Math" : "Reading and Writing"} review</h2>
        {selected.some((m) => !m.rows.length) && (
          <p className="sr-empty">
            Question details are unavailable for{" "}
            {selected
              .filter((m) => !m.rows.length)
              .map((m) => sectionLabel(m.key))
              .join(" and ")}
            . Only module scores were provided.
          </p>
        )}
        {selected.some((m) => m.rows.length > 0) && (
          <>
            <div className="sr-filters">
              {["All", "Incorrect", "Correct", "Flagged"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => change(f)}
                >
                  {filter === f && <Selection id="review-filter" />}
                  {f}
                </button>
              ))}
            </div>
            {!list.length && <p>No questions match this filter.</p>}
            {list.map(({ m, q, i }) => (
              <section className="sr-row" key={filter + m.key + q.id}>
                <div>
                  <div className="sr-meta">
                    {q.is_correct ? (
                      <CheckCircle2 aria-label="Correct" className="good" />
                    ) : (
                      <XCircle aria-label="Incorrect" className="bad" />
                    )}
                    Q{i + 1} <strong>{sectionLabel(m.key)}</strong>
                    {q.domain && <span>{q.domain}</span>}
                    {q.difficulty && <span>{q.difficulty}</span>}
                    {m.answers.flags[q.id] && <Bookmark size={16} />}
                  </div>
                  <p>{q.prompt}</p>
                  <small>
                    Your answer: {m.answers.responses[q.id] || "Unanswered"} ·
                    Correct: {q.correct_answer}
                  </small>
                </div>
                <button onClick={() => show({ m, i })}>
                  Review in test view <ArrowUpRight size={16} />
                </button>
              </section>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
