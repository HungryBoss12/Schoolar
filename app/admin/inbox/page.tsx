"use client";
import { Selection } from "../../metal";

import { useEffect, useState } from "react";
import AdminGate from "../../admin-gate";
import type { Profile } from "../../profile";
import {
  collectLinks,
  getInboxItem,
  inboxErrorMessage,
  listInbox,
  reviewTutorSubmission,
  setTutorPublished,
  signedCertificateUrl,
  type InboxCard,
  type InboxFilter,
  type InboxItem,
} from "../../admin-inbox";

const tabs: Array<[InboxFilter, string]> = [
  ["all", "All pending"],
  ["onboarding", "Onboarding"],
  ["reapply", "Reapply"],
  ["certificates", "Certificates"],
  ["history", "History"],
];

export default function AdminInboxPage() {
  return (
    <AdminGate section="inbox">
      {(profile) => <InboxPanel profile={profile} />}
    </AdminGate>
  );
}

function InboxPanel({ profile }: { profile: Profile }) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [rows, setRows] = useState<InboxCard[]>([]);
  const [item, setItem] = useState<InboxItem | null>(null);
  const [reason, setReason] = useState("");
  const [publish, setPublish] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh(nextFilter = filter) {
    setRows(await listInbox(nextFilter));
  }

  useEffect(() => {
    void refresh(filter).catch((cause: unknown) =>
      setError(inboxErrorMessage(cause)),
    );
  }, [filter]);

  async function openItem(id: string) {
    setError("");
    setNotice("");
    setReason("");
    try {
      const next = await getInboxItem(id);
      setItem(next);
      setPublish(next.published);
      const signed: Record<string, string> = {};
      for (const cert of next.certificates) {
        try {
          signed[cert.id] = await signedCertificateUrl(cert.file_url);
        } catch {
          signed[cert.id] = "";
        }
      }
      setLinks(signed);
    } catch (cause) {
      setError(inboxErrorMessage(cause));
    }
  }

  async function decide(decision: "approved" | "rejected") {
    if (!item) return;
    if (decision === "rejected" && !reason.trim()) {
      setError("Rejection requires a reason.");
      return;
    }
    try {
      const next = await reviewTutorSubmission(
        item.id,
        decision,
        reason,
        publish,
      );
      setItem(next);
      setNotice(
        decision === "approved"
          ? "Submission approved."
          : "Submission rejected.",
      );
      await refresh();
    } catch (cause) {
      setError(inboxErrorMessage(cause));
    }
  }

  async function togglePublished() {
    if (!item) return;
    try {
      const next = await setTutorPublished(item.tutor_id, !item.published);
      setItem({ ...item, published: next.published });
      setPublish(next.published);
      setNotice(next.published ? "Tutor published." : "Tutor unpublished.");
    } catch (cause) {
      setError(inboxErrorMessage(cause));
    }
  }

  const external = item
    ? [
        ...collectLinks(item.contact_details),
        ...collectLinks(item.misc_details),
      ]
    : [];

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Admin</p>
      <h1>
        Tutor <em>inbox</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="admin-actions">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="btn queue-filter"
            aria-pressed={filter === key}
            onClick={() => {
              setFilter(key);
              setItem(null);
            }}
          >
            {filter === key && <Selection id="admin-inbox" />}
            {label}
          </button>
        ))}
      </div>
      <div className="admin-inbox">
        <section className="account-card">
          {rows.length === 0 ? (
            <p>No submissions in this queue.</p>
          ) : (
            rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className={
                  item?.id === row.id
                    ? "admin-inbox-card is-active"
                    : "admin-inbox-card"
                }
                onClick={() => void openItem(row.id)}
              >
                <strong>{row.full_name || "Unnamed tutor"}</strong>
                <span>
                  {row.submission_type} · {row.status}
                </span>
                <span>{row.subjects.join(", ") || "No subjects"}</span>
              </button>
            ))
          )}
        </section>
        <section className="account-card admin-inspector">
          {!item ? (
            <p>Select a candidate to review infos, links, and certificates.</p>
          ) : (
            <>
              <h2>{item.full_name || "Unnamed tutor"}</h2>
              <p>
                {item.submission_type} · {item.status}
                {item.tutor_status ? ` · ${item.tutor_status}` : ""}
              </p>
              <p>{item.bio || "No bio."}</p>
              <p>
                Rate: {item.hourly_rate ?? "—"} {item.currency || ""}
              </p>
              <p>Availability: {JSON.stringify(item.availability)}</p>
              <p>Contact: {JSON.stringify(item.contact_details)}</p>
              <p>Notes: {JSON.stringify(item.misc_details)}</p>
              {external.length > 0 && (
                <ul>
                  {external.map((href) => (
                    <li key={href}>
                      <a href={href} target="_blank" rel="noreferrer">
                        {href}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <h3>Certificates</h3>
              {item.certificates.length === 0 ? (
                <p>No certificates.</p>
              ) : (
                <ul>
                  {item.certificates.map((cert) => (
                    <li key={cert.id}>
                      {cert.title} · {cert.status}{" "}
                      {links[cert.id] ? (
                        <a
                          href={links[cert.id]}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open file
                        </a>
                      ) : (
                        <span>Preview unavailable</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {item.rejections.length > 0 && (
                <>
                  <h3>Prior rejections</h3>
                  <ul>
                    {item.rejections.map((row) => (
                      <li key={row.id}>
                        {row.submission_type}:{" "}
                        {row.admin_reason || "No reason stored"}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {item.status === "pending" && (
                <>
                  <label>
                    Reason
                    <textarea
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>
                  {item.submission_type !== "certificate_update" && (
                    <label>
                      <input
                        type="checkbox"
                        checked={publish}
                        onChange={(event) => setPublish(event.target.checked)}
                      />{" "}
                      Publish after approval
                    </label>
                  )}
                  <div className="admin-actions">
                    <button
                      type="button"
                      className="btn dark"
                      onClick={() => void decide("approved")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={!reason.trim()}
                      onClick={() => void decide("rejected")}
                    >
                      Reject
                    </button>
                  </div>
                </>
              )}
              {item.tutor_status === "confirmed" && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void togglePublished()}
                >
                  {item.published ? "Unpublish tutor" : "Publish tutor"}
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
