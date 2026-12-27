"use client";

import { useEffect, useState } from "react";
import { ConfirmAction } from "../../river-ui";
import AdminGate from "../../admin-gate";
import {
  createAdminAccount,
  hierarchyErrorMessage,
  listAdmins,
  promoteAdmin,
  revokeAdmin,
  setAdminBan,
  switchAdmin,
  type AdminAccount,
} from "../../admin-hierarchy";
import type { Profile } from "../../profile";

export default function AdminAdminsPage() {
  return (
    <AdminGate section="admins">
      {(profile) => <AdminsPanel profile={profile} />}
    </AdminGate>
  );
}

function AdminsPanel({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<AdminAccount[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"padmin" | "tadmin">("padmin");
  const [promoteId, setPromoteId] = useState("");
  const [createdPassword, setCreatedPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setRows(await listAdmins());
  }

  useEffect(() => {
    void refresh().catch((cause: unknown) =>
      setError(hierarchyErrorMessage(cause)),
    );
  }, []);

  async function create() {
    try {
      const created = await createAdminAccount({
        full_name: name,
        email,
        password,
        role,
      });
      setCreatedPassword(created.password);
      setNotice("Admin account created.");
      setName("");
      setEmail("");
      setPassword("");
      await refresh();
    } catch (cause) {
      setError(hierarchyErrorMessage(cause));
    }
  }

  async function promote() {
    try {
      await promoteAdmin(promoteId.trim(), role);
      setNotice("Account promoted.");
      setPromoteId("");
      await refresh();
    } catch (cause) {
      setError(hierarchyErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Admin <em>accounts</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="account-card">
        <h2>Create admin</h2>
        <label>
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Email
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          Role
          <select
            value={role}
            onChange={(event) =>
              setRole(event.target.value as "padmin" | "tadmin")
            }
          >
            <option value="padmin">Platform Admin</option>
            <option value="tadmin">Test Admin</option>
          </select>
        </label>
        <button
          type="button"
          className="btn dark"
          onClick={() => void create()}
        >
          Create admin
        </button>
        {createdPassword && <p>Temporary password: {createdPassword}</p>}
      </section>
      <section className="account-card">
        <h2>Promote existing account</h2>
        <label>
          User id
          <input
            value={promoteId}
            onChange={(event) => setPromoteId(event.target.value)}
          />
        </label>
        <button type="button" className="btn" onClick={() => void promote()}>
          Promote to {role}
        </button>
      </section>
      <section className="account-card">
        <h2>Platform and test admins</h2>
        {rows.length === 0 ? (
          <p>No padmin or tadmin accounts yet.</p>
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
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last activity</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.full_name || "—"}</td>
                    <td>{row.email || "—"}</td>
                    <td>
                      <span className={"status-badge status-" + row.role}>
                        {row.role.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>{row.is_banned ? "Banned" : "Active"}</td>
                    <td>
                      {row.last_sign_in_at
                        ? new Date(row.last_sign_in_at).toLocaleString()
                        : "—"}
                    </td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          void switchAdmin(
                            row.id,
                            row.role === "padmin" ? "tadmin" : "padmin",
                          )
                            .then(refresh)
                            .catch((cause: unknown) =>
                              setError(hierarchyErrorMessage(cause)),
                            )
                        }
                      >
                        Switch type
                      </button>
                      {row.is_banned ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={() =>
                            void setAdminBan(row.id, false, "")
                              .then(refresh)
                              .catch((cause) =>
                                setError(hierarchyErrorMessage(cause)),
                              )
                          }
                        >
                          Unban
                        </button>
                      ) : (
                        <ConfirmAction
                          label="Ban"
                          question={"Ban " + (row.email || "this admin") + "?"}
                          confirm={() =>
                            setAdminBan(row.id, true, "")
                              .then(refresh)
                              .catch((cause) =>
                                setError(hierarchyErrorMessage(cause)),
                              )
                          }
                        />
                      )}
                      <ConfirmAction
                        label="Revoke"
                        question={
                          "Revoke admin access for " +
                          (row.email || "this account") +
                          "?"
                        }
                        confirm={() =>
                          revokeAdmin(row.id)
                            .then(refresh)
                            .catch((cause) =>
                              setError(hierarchyErrorMessage(cause)),
                            )
                        }
                      />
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
