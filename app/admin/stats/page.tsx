"use client";
import { Count } from "../../motion-ui";
import { Trend, Completion } from "./trend";
import { SaveButton } from "../../river-ui";

import { useEffect, useState } from "react";
import AdminGate from "../../admin-gate";
import {
  adminErrorMessage,
  formatMetric,
  listAdminTests,
  loadStats,
  loadWritingReview,
  saveWritingBand,
  type AdminTestRow,
  type StatsResult,
} from "../../admin-testing";

export default function AdminStatsPage() {
  return <AdminGate section="stats">{() => <StatsPanel />}</AdminGate>;
}

function StatsPanel() {
  const [tests, setTests] = useState<AdminTestRow[]>([]);
  const [testId, setTestId] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [stats, setStats] = useState<StatsResult | null>(null);
  const [reviewId, setReviewId] = useState("");
  const [writing, setWriting] = useState("");
  const [task1, setTask1] = useState("");
  const [task2, setTask2] = useState("");
  const [band, setBand] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void listAdminTests()
      .then(setTests)
      .catch((cause: unknown) => setError(adminErrorMessage(cause)));
  }, []);

  useEffect(() => {
    let current = true;
    void loadStats({ testId, type, from, to })
      .then((data) => {
        if (current) setStats(data);
      })
      .catch((cause: unknown) => {
        if (current) setError(adminErrorMessage(cause));
      });
    return () => {
      current = false;
    };
  }, [from, testId, to, type]);

  async function openReview(attemptId: string) {
    setError("");
    try {
      const review = await loadWritingReview(attemptId);
      setReviewId(attemptId);
      const responses =
        review.writing &&
        typeof review.writing === "object" &&
        "responses" in review.writing
          ? review.writing.responses
          : review.writing;
      setWriting(JSON.stringify(responses, null, 2));
      setTask1(
        typeof review.writing_score.task1 === "number"
          ? String(review.writing_score.task1)
          : "",
      );
      setTask2(
        typeof review.writing_score.task2 === "number"
          ? String(review.writing_score.task2)
          : "",
      );
      setBand(
        typeof review.writing_score.band === "number"
          ? String(review.writing_score.band)
          : "",
      );
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
  }

  async function saveBand() {
    try {
      await saveWritingBand(
        reviewId,
        Number(task1),
        Number(task2),
        Number(band),
      );
      setNotice("Writing band saved.");
      return true;
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
    return false;
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Sitting <em>stats</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p className={notice.includes("saved.") ? "sr-only" : ""} role="status">
          {notice}
        </p>
      )}
      <section className="account-card data-filters">
        <label>
          Test
          <select
            value={testId}
            onChange={(event) => setTestId(event.target.value)}
          >
            <option value="">All tests</option>
            {tests.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            <option value="">All</option>
            <option value="ielts">IELTS</option>
            <option value="sat">SAT</option>
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </section>
      <div className="admin-kpis">
        <div className="admin-kpi">
          Sittings
          <strong>{stats ? <Count value={stats.sittings} /> : "—"}</strong>
        </div>
        <div className="admin-kpi">
          Attempts
          <strong>{stats ? <Count value={stats.attempts} /> : "—"}</strong>
        </div>
        <div className="admin-kpi">
          Completion
          {stats?.completion_rate != null && (
            <Completion percent={stats.completion_rate} />
          )}
          <strong>
            {stats
              ? stats.completion_rate == null
                ? "—"
                : formatMetric(stats.completion_rate) + "%"
              : "—"}
          </strong>
        </div>
        <div className="admin-kpi">
          IELTS average
          <strong>{stats ? formatMetric(stats.ielts_average) : "—"}</strong>
        </div>
        <div className="admin-kpi">
          SAT average
          <strong>{stats ? formatMetric(stats.sat_average) : "—"}</strong>
          <span>
            EBRW {stats ? formatMetric(stats.sat_ebrw_average) : "—"} · Math{" "}
            {stats ? formatMetric(stats.sat_math_average) : "—"}
          </span>
        </div>
      </div>
      {stats && <Trend rows={stats.results} />}
      <section className="account-card">
        <h2>Results</h2>
        {!stats || stats.results.length === 0 ? (
          <p>No results in this range.</p>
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
                  <th>Tester</th>
                  <th>Test</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th data-numeric>Score</th>
                  <th></th>
                </tr>
              </thead>
              <tbody key={JSON.stringify([testId, type, from, to])}>
                {stats.results.map((row) => (
                  <tr key={row.attempt_id}>
                    <td>{row.tester_name}</td>
                    <td>{row.title}</td>
                    <td>{row.type}</td>
                    <td>
                      <span className={"status-badge status-" + row.status}>
                        {row.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td data-numeric>{row.total_score ?? "—"}</td>
                    <td>
                      {row.type === "ielts" && row.status === "submitted" ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => void openReview(row.attempt_id)}
                        >
                          Writing
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {reviewId && (
        <section className="account-card">
          <h2>Writing review</h2>
          <pre>{writing}</pre>
          <label>
            Task 1
            <input
              value={task1}
              onChange={(event) => setTask1(event.target.value)}
            />
          </label>
          <label>
            Task 2
            <input
              value={task2}
              onChange={(event) => setTask2(event.target.value)}
            />
          </label>
          <label>
            Band
            <input
              value={band}
              onChange={(event) => setBand(event.target.value)}
            />
          </label>
          <SaveButton className="btn dark" save={saveBand}>
            Save band
          </SaveButton>
        </section>
      )}
    </main>
  );
}
