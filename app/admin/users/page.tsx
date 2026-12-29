"use client";

import { useEffect, useMemo, useState } from "react";
import { Avatar } from "../../river-ui";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import RoleGate from "../../role-gate";
import { canAccessAdminSection, type Profile } from "../../profile";
import {
  listAdminUsers,
  setUserBan,
  updateUserProfile,
  usersErrorMessage,
  viewAdminProfile,
  type AdminUserRow,
  type ProfileSnapshot,
} from "../../admin-users";

type Tab = "tutoring" | "testers";
type SortKey = "newest" | "name" | "status";

export default function AdminUsersPage() {
  return (
    <RoleGate allow="admin">
      {(profile) =>
        canAccessAdminSection(
          profile.role,
          profile.role === "tadmin" ? "testers" : "users",
        ) ? (
          <UsersPanel profile={profile} />
        ) : (
          <main className="account-shell frame">
            <p className="account-kicker">Admin</p>
            <h1>
              Access <em>restricted</em>
            </h1>
            <p>This admin section is not available for your role.</p>
          </main>
        )
      }
    </RoleGate>
  );
}

function UsersPanel({ profile }: { profile: Profile }) {
  const requestedTab = useSearchParams().get("tab");
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const tab: Tab =
    profile.role === "tadmin" ||
    (profile.role === "master_admin" && requestedTab === "testers")
      ? "testers"
      : "tutoring";
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [tutorStatus, setTutorStatus] = useState("");
  const [banned, setBanned] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [error, setError] = useState("");
  const [view, setView] = useState<ProfileSnapshot | null>(null);
  const [edit, setEdit] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editSubjects, setEditSubjects] = useState("");
  const [banTarget, setBanTarget] = useState<AdminUserRow | null>(null);
  const [banReason, setBanReason] = useState("");

  async function refresh() {
    setRows(await listAdminUsers());
  }

  useEffect(() => {
    void refresh().catch((cause: unknown) =>
      setError(usersErrorMessage(cause)),
    );
  }, []);

  const visible = useMemo(() => {
    const filtered = rows.filter((row) => {
      if (
        tab === "testers"
          ? row.role !== "tester"
          : row.role !== "user" && row.role !== "tutor"
      )
        return false;
      if (role && row.role !== role) return false;
      if (tutorStatus && row.tutor_status !== tutorStatus) return false;
      if (banned === "banned" && !row.is_banned) return false;
      if (banned === "active" && row.is_banned) return false;
      const hay = `${row.full_name ?? ""} ${row.email ?? ""}`.toLowerCase();
      return hay.includes(query.trim().toLowerCase());
    });
    return filtered.sort((a, b) => {
      if (sort === "name")
        return (a.full_name ?? "").localeCompare(b.full_name ?? "");
      if (sort === "status") return Number(a.is_banned) - Number(b.is_banned);
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [banned, query, role, rows, sort, tab, tutorStatus]);

  async function openView(id: string) {
    setError("");
    try {
      setView(await viewAdminProfile(id));
    } catch (cause) {
      setError(usersErrorMessage(cause));
    }
  }

  async function saveEdit() {
    if (!edit) return;
    try {
      await updateUserProfile(edit.id, {
        full_name: editName,
        bio: editBio,
        subjects: editSubjects
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      });
      setEdit(null);
      await refresh();
    } catch (cause) {
      setError(usersErrorMessage(cause));
    }
  }

  async function confirmBan() {
    if (!banTarget) return;
    try {
      await setUserBan(banTarget.id, !banTarget.is_banned, banReason);
      setBanTarget(null);
      setBanReason("");
      await refresh();
    } catch (cause) {
      setError(usersErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        {tab === "testers" ? (
          <>
            Tester <em>list</em>
          </>
        ) : (
          <>
            Users <em>and tutors</em>
          </>
        )}
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card data-filters">
        <div className="admin-actions">
          {profile.role !== "tadmin" && (
            <button
              type="button"
              className={tab === "tutoring" ? "btn dark" : "btn"}
              onClick={() => history.pushState(null, "", "/admin/users")}
            >
              Users & Tutors list
            </button>
          )}
          {profile.role !== "padmin" && (
            <button
              type="button"
              className={tab === "testers" ? "btn dark" : "btn"}
              onClick={() =>
                history.pushState(null, "", "/admin/users?tab=testers")
              }
            >
              Tester list
            </button>
          )}
          {profile.role !== "padmin" && (
            <Link className="btn" href="/admin/users/import">
              Import accountbase
            </Link>
          )}
        </div>
        <label>
          Search
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {tab === "tutoring" && (
          <>
            <label>
              Role
              <select
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="">All</option>
                <option value="user">User</option>
                <option value="tutor">Tutor</option>
              </select>
            </label>
            <label>
              Tutor status
              <select
                value={tutorStatus}
                onChange={(event) => setTutorStatus(event.target.value)}
              >
                <option value="">All</option>
                <option value="unconfirmed">Unconfirmed</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </label>
          </>
        )}
        <label>
          Ban state
          <select
            value={banned}
            onChange={(event) => setBanned(event.target.value)}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="banned">Banned</option>
          </select>
        </label>
        <label>
          Sort
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
          >
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="status">Status</option>
          </select>
        </label>
        {visible.length === 0 ? (
          <p>No accounts match this filter.</p>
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
                  <th>Banned</th>
                  <th></th>
                </tr>
              </thead>
              <tbody
                key={JSON.stringify([query, role, tutorStatus, banned, sort])}
              >
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="audit-name">
                        <Avatar name={row.full_name || row.email || "?"} />
                        {row.full_name || "—"}
                      </span>
                    </td>
                    <td>{row.email || "—"}</td>
                    <td>
                      <span className={"status-badge status-" + row.role}>
                        {row.role.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td>{row.tutor_status || "—"}</td>
                    <td>{row.is_banned ? "Banned" : "Active"}</td>
                    <td className="admin-actions">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void openView(row.id)}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEdit(row);
                          setEditName(row.full_name ?? "");
                          setEditBio("");
                          setEditSubjects("");
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setBanTarget(row)}
                      >
                        {row.is_banned ? "Unban" : "Ban"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {view && (
        <section className="account-card admin-modal">
          <p className="admin-badge">Read-only · Audit logged</p>
          <h2>{view.full_name || "Profile"}</h2>
          <p>{view.email}</p>
          <p>
            {view.role} · {view.tutor_status || "—"} ·{" "}
            {view.is_banned ? "Banned" : "Active"}
          </p>
          <p>{view.bio || "No bio."}</p>
          <p>Subjects: {view.subjects.join(", ") || "—"}</p>
          <p>
            {view.role === "tester"
              ? `${view.attempt_count} test attempt(s)`
              : `${view.booking_count} booking(s)`}
          </p>
          <button type="button" className="btn" onClick={() => setView(null)}>
            Close
          </button>
        </section>
      )}
      {edit && (
        <section className="account-card admin-modal">
          <h2>Edit profile</h2>
          <label>
            Name
            <input
              value={editName}
              onChange={(event) => setEditName(event.target.value)}
            />
          </label>
          <label>
            Bio
            <textarea
              value={editBio}
              onChange={(event) => setEditBio(event.target.value)}
            />
          </label>
          <label>
            Subjects
            <input
              value={editSubjects}
              onChange={(event) => setEditSubjects(event.target.value)}
            />
          </label>
          <div className="admin-actions">
            <button
              type="button"
              className="btn dark"
              onClick={() => void saveEdit()}
            >
              Save
            </button>
            <button type="button" className="btn" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {banTarget && (
        <section className="account-card admin-modal">
          <h2>{banTarget.is_banned ? "Unban account" : "Ban account"}</h2>
          <p>{banTarget.full_name || banTarget.email}</p>
          <label>
            Reason
            <input
              value={banReason}
              onChange={(event) => setBanReason(event.target.value)}
            />
          </label>
          <div className="admin-actions">
            <button
              type="button"
              className="btn dark"
              onClick={() => void confirmBan()}
            >
              Confirm
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setBanTarget(null)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
