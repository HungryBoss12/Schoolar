"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminGate from "../../admin-gate";
import type { Profile } from "../../profile";
import {
  adminErrorMessage,
  listAdminTests,
  type AdminTestRow,
} from "../../admin-testing";

export default function AdminTestsPage() {
  return (
    <AdminGate section="tests">
      {(profile) => <TestsList profile={profile} />}
    </AdminGate>
  );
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
        return (
          hay.includes(query.trim().toLowerCase()) ||
          row.test_code
            .toLowerCase()
            .includes(query.toLowerCase().replace(/[\s-]/g, ""))
        );
      }),
    [query, rows, type],
  );

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setError("");
    } catch {
      setError("Select and copy the test code manually.");
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Mock <em>tests</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card data-filters">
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
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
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
        {visible.length === 0 ? (
          <p>No tests match this filter.</p>
        ) : (
          <div className="sitting-grid">
            {visible.map((row) => (
              <article key={row.id}>
                <div className="between">
                  <b>{row.type.toUpperCase()}</b>
                  <span className={"status-badge status-" + row.sitting_status}>
                    {row.sitting_status}
                  </span>
                </div>
                <h2>{row.title}</h2>
                <p>{row.description}</p>
                <div className="between">
                  <span>Code · {row.code_status}</span>
                  <strong>
                    {row.test_code.replace(/^(.{4})(.+)/, "$1 $2")}
                  </strong>
                </div>
                <div className="between">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void copyCode(row.test_code)}
                  >
                    {copied === row.test_code ? "Copied" : "Copy"}
                  </button>
                  {["draft", "scheduled"].includes(row.sitting_status) && (
                    <Link href={`/admin/tests/${row.type}?id=${row.id}`}>
                      Edit
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
