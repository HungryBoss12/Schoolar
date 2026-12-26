"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminGate from "../../admin-gate";
import WorkspaceNav from "../../workspace-nav";
import type { Profile } from "../../profile";
import { adminErrorMessage, listAdminTests, type AdminTestRow } from "../../admin-testing";

export default function AdminTestsPage() {
  return <AdminGate section="tests">{(profile) => <TestsList profile={profile} />}</AdminGate>;
}

function TestsList({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<AdminTestRow[]>([]);
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    void listAdminTests()
      .then(setRows)
      .catch((cause: unknown) => setError(adminErrorMessage(cause)));
  }, []);

  const visible = useMemo(
    () =>
      rows.filter((row) => {
        if (type && row.type !== type) return false;
        const hay = `${row.title} ${row.test_code}`.toLowerCase();
        return hay.includes(query.trim().toLowerCase());
      }),
    [query, rows, type],
  );

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
  }

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="admin" staffRole={profile.role} />
      <p className="account-kicker">Admin</p>
      <h1>
        Mock <em>tests</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        <div className="admin-actions">
          <Link className="btn dark" href="/admin/tests/ielts">
            Add IELTS
          </Link>
          <Link className="btn dark" href="/admin/tests/sat">
            Add SAT
          </Link>
        </div>
        <label>
          Search
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label>
          Type
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">All</option>
            <option value="ielts">IELTS</option>
            <option value="sat">SAT</option>
          </select>
        </label>
        {visible.length === 0 ? (
          <p>No tests match this filter.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Code</th>
                <th>Sitting</th>
                <th>Code status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td>{row.title}</td>
                  <td>{row.type}</td>
                  <td>
                    {row.test_code}{" "}
                    <button type="button" className="btn" onClick={() => void copyCode(row.test_code)}>
                      {copied === row.test_code ? "Copied" : "Copy"}
                    </button>
                  </td>
                  <td>{row.sitting_status}</td>
                  <td>{row.code_status}</td>
                  <td>
                    {row.sitting_status === "draft" || row.sitting_status === "scheduled" ? (
                      <Link href={`/admin/tests/${row.type}?id=${row.id}`}>Edit</Link>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
