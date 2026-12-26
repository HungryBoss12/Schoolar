"use client";

import { useState } from "react";
import RoleGate from "../../role-gate";
import WorkspaceNav from "../../workspace-nav";
import { enterTestByCode, testingErrorMessage } from "../../testing";

export default function TesterEnterPage() {
  return (
    <RoleGate allow="tester">{() => <EnterCodeForm />}</RoleGate>
  );
}

function EnterCodeForm() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const session = await enterTestByCode(code);
      if (session.status === "submitted" || session.status === "force_ended") {
        location.assign("/tester/results?id=" + session.attempt_id);
        return;
      }
      location.assign("/tester/exam?id=" + session.attempt_id);
    } catch (cause) {
      setError(testingErrorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="tester" />
      <p className="account-kicker">Tester</p>
      <h1>
        Enter a <em>code</em>
      </h1>
      <section className="account-card">
        {error && <p role="alert">{error}</p>}
        <form className="stack-fields" onSubmit={(event) => void submit(event)}>
          <label>
            Test code
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              required
            />
          </label>
          <button className="btn dark" type="submit" disabled={busy}>
            Start test
          </button>
        </form>
      </section>
    </main>
  );
}
