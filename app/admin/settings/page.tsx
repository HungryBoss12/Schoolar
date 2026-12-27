"use client";
import { SaveButton } from "../../river-ui";

import { useEffect, useState } from "react";
import AdminGate from "../../admin-gate";
import {
  inboxErrorMessage,
  loadAdminApiStatus,
  loadCooldownHours,
  updateCooldownHours,
  type AdminApiStatus,
} from "../../admin-inbox";
import type { Profile } from "../../profile";

export default function AdminSettingsPage() {
  return (
    <AdminGate section="settings">
      {(profile) => <SettingsPanel profile={profile} />}
    </AdminGate>
  );
}

function SettingsPanel({ profile }: { profile: Profile }) {
  const [hours, setHours] = useState("24");
  const [status, setStatus] = useState<AdminApiStatus | null>(null);
  const [statusFailed, setStatusFailed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const showApi = profile.role === "master_admin";

  useEffect(() => {
    void loadCooldownHours()
      .then((value) => setHours(String(value)))
      .catch((cause: unknown) => setError(inboxErrorMessage(cause)));
    if (!showApi) return;
    void loadAdminApiStatus()
      .then((value) => {
        setStatus(value);
        setStatusFailed(false);
      })
      .catch((cause: unknown) => {
        setStatusFailed(true);
        setError(inboxErrorMessage(cause));
      });
  }, [showApi]);

  async function save() {
    const next = Number(hours);
    if (!Number.isInteger(next) || next < 1) {
      setError("Cooldown must be a positive integer.");
      return false;
    }
    try {
      const saved = await updateCooldownHours(next);
      setHours(String(saved.value));
      setNotice("Cooldown saved.");
      setError("");
      return true;
    } catch (cause) {
      setError(inboxErrorMessage(cause));
    }
    return false;
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        {showApi ? (
          <>
            Settings <em>and API</em>
          </>
        ) : (
          <>
            Cooldown <em>setting</em>
          </>
        )}
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p className={notice.includes("saved.") ? "sr-only" : ""} role="status">
          {notice}
        </p>
      )}
      <section className="account-card" onInput={() => setError("")}>
        <h2>Tutor reapply cooldown</h2>
        <label>
          Hours
          <input
            inputMode="numeric"
            value={hours}
            onChange={(event) => setHours(event.target.value)}
          />
        </label>
        <SaveButton className="btn dark" save={save}>
          Save cooldown
        </SaveButton>
      </section>
      {showApi && (
        <section className="account-card" onInput={() => setError("")}>
          <h2>API status</h2>
          <p>Read-only Worker flags. Secret values are never shown.</p>
          <p>
            Click mode: {status ? status.clickMode : statusFailed ? "—" : "…"}
          </p>
          <p>
            Click configured:{" "}
            {status ? String(status.clickConfigured) : statusFailed ? "—" : "…"}
          </p>
          <p>
            Supabase service role:{" "}
            {status
              ? String(status.supabaseServiceConfigured)
              : statusFailed
                ? "—"
                : "…"}
          </p>
          <p>
            Prepare webhook:{" "}
            {status?.webhookUrls.clickPrepare || (statusFailed ? "—" : "…")}
          </p>
          <p>
            Click webhook:{" "}
            {status?.webhookUrls.clickWebhook || (statusFailed ? "—" : "…")}
          </p>
        </section>
      )}
    </main>
  );
}
