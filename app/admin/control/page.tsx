"use client";

import { useEffect, useState } from "react";
import AdminGate from "../../admin-gate";
import type { Profile } from "../../profile";
import {
  adminErrorMessage,
  endTest,
  listAdminTests,
  loadMonitor,
  pauseTest,
  setCodeStatus,
  startTest,
  type AdminTestRow,
  type CodeStatus,
  type MonitorRow,
} from "../../admin-testing";

export default function AdminControlPage() {
  return (
    <AdminGate section="control">
      {(profile) => <ControlPanel profile={profile} />}
    </AdminGate>
  );
}

function ControlPanel({ profile }: { profile: Profile }) {
  const [tests, setTests] = useState<AdminTestRow[]>([]);
  const [testId, setTestId] = useState("");
  const [rows, setRows] = useState<MonitorRow[]>([]);
  const [error, setError] = useState("");

  const selected = tests.find((row) => row.id === testId) ?? null;

  async function refresh() {
    const next = await listAdminTests();
    setTests(next);
    if (testId) setRows(await loadMonitor(testId));
  }

  useEffect(() => {
    void refresh().catch((cause: unknown) =>
      setError(adminErrorMessage(cause)),
    );
  }, [testId]);

  useEffect(() => {
    if (!testId) return;
    const poll = window.setInterval(() => {
      void loadMonitor(testId)
        .then(setRows)
        .catch((cause: unknown) => setError(adminErrorMessage(cause)));
    }, 4000);
    return () => window.clearInterval(poll);
  }, [testId]);

  async function run(action: () => Promise<void>) {
    setError("");
    try {
      await action();
      await refresh();
    } catch (cause) {
      setError(adminErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Test <em>control</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        <label>
          Test
          <select
            value={testId}
            onChange={(event) => setTestId(event.target.value)}
          >
            <option value="">Select a test</option>
            {tests.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title} · {row.sitting_status}
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <>
            <p>
              {selected.test_code} · {selected.sitting_status} ·{" "}
              {selected.code_status}
            </p>
            <div className="admin-actions">
              <button
                type="button"
                className="btn dark"
                onClick={() => void run(() => startTest(selected.id))}
              >
                Start
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void run(() => pauseTest(selected.id))}
              >
                Pause
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void run(() => endTest(selected.id))}
              >
                End
              </button>
              {(["active", "locked", "revoked"] as CodeStatus[]).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    className="btn"
                    onClick={() =>
                      void run(() => setCodeStatus(selected.id, status))
                    }
                  >
                    {status}
                  </button>
                ),
              )}
            </div>
          </>
        )}
      </section>
      <section className="account-card">
        <h2>Live sitting</h2>
        {rows.length === 0 ? (
          <p>No attempts for this test.</p>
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
                  <th>Section</th>
                  <th>Answered</th>
                  <th>Remaining</th>
                  <th>Heartbeat</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.attempt_id}>
                    <td>{row.tester_name}</td>
                    <td>{row.current_section_key ?? "—"}</td>
                    <td>{row.answered_count}</td>
                    <td>{row.remaining_seconds ?? "—"}</td>
                    <td>
                      {row.last_heartbeat_at
                        ? new Date(row.last_heartbeat_at).toLocaleTimeString()
                        : "—"}
                    </td>
                    <td>
                      <span className={"status-badge status-" + row.status}>
                        {row.status.replaceAll("_", " ")}
                      </span>
                    </td>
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
