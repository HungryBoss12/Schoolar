"use client";

import { useEffect, useState } from "react";

import type { Profile } from "../../../profile";
import {
  downloadCsv,
  importTesters,
  listAdminUsers,
  parseAccountFile,
  previewImportRows,
  usersErrorMessage,
  type ImportPreviewRow,
} from "../../../admin-users";

export default function ImportPanel({
  masterId,
  onSaved,
}: {
  profile: Profile;
  masterId?: string;
  onSaved?: (text: string) => void;
}) {
  const [preview, setPreview] = useState<ImportPreviewRow[]>([]);
  const [existing, setExisting] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void listAdminUsers()
      .then((rows) =>
        setExisting(rows.map((row) => row.email || "").filter(Boolean)),
      )
      .catch((cause: unknown) => setError(usersErrorMessage(cause)));
  }, []);

  async function onFile(file: File | null) {
    if (!file) return;
    setError("");
    try {
      const rows = await parseAccountFile(file);
      setPreview(previewImportRows(rows, existing));
    } catch (cause) {
      setError(usersErrorMessage(cause));
    }
  }

  async function submit() {
    const valid = preview.filter((row) => row.status === "valid");
    if (valid.length === 0) {
      setError("No valid rows to import.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await importTesters(valid);
      if (onSaved)
        onSaved(`Created ${result.created}. Skipped ${result.skipped}.`);
      else setNotice(`Created ${result.created}. Skipped ${result.skipped}.`);
      downloadCsv("tester-credentials.csv", result.credentialsCsv);
    } catch (cause) {
      setError(usersErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  const validCount = preview.filter((row) => row.status === "valid").length;

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Import <em>testers</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="account-card">
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "tester-accountbase-template.csv",
              "full_name,email,password\n",
            )
          }
        >
          Download template
        </button>
        <label>
          Accountbase file
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(event) => void onFile(event.target.files?.[0] ?? null)}
          />
        </label>
        {preview.length > 0 && (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Data table"
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row, index) => (
                  <tr key={row.email + index}>
                    <td>{row.full_name || "—"}</td>
                    <td>{row.email || "—"}</td>
                    <td>
                      <span className={"status-badge status-" + row.status}>
                        {row.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>{row.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button
          type="button"
          className="btn dark"
          disabled={busy || validCount === 0}
          onClick={() => void submit()}
        >
          Import valid rows
        </button>
      </section>
    </main>
  );
}
