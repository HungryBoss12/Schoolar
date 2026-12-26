"use client";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import { cooldownState, loadCooldownHours } from "../../profile";
import { supabase } from "../../supabase";

type Submission = {
  status: "pending" | "approved" | "rejected";
  admin_reason: string | null;
  created_at: string;
  submission_type: string;
};

export default function TutorInboxPage() {
  return (
    <RoleGate allow="tutor-inbox">
      {(profile) => <Inbox tutorId={profile.id} />}
    </RoleGate>
  );
}

function Inbox({ tutorId }: { tutorId: string }) {
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [hours, setHours] = useState(24);
  const [lastSubmitted, setLastSubmitted] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        setHours(await loadCooldownHours());
        const latest = await supabase()
          .from("tutor_review_submissions")
          .select("status, admin_reason, created_at, submission_type")
          .eq("tutor_id", tutorId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (latest.error) throw latest.error;
        setSubmission((latest.data as Submission | null) ?? null);
        const tutor = await supabase()
          .from("tutor_profiles")
          .select("last_submitted_at")
          .eq("user_id", tutorId)
          .maybeSingle();
        if (tutor.error) throw tutor.error;
        setLastSubmitted(tutor.data?.last_submitted_at ?? null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not load your inbox.");
      }
    })();
  }, [tutorId]);

  const cooldown = cooldownState(lastSubmitted, hours);
  const pending = submission?.status === "pending";

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Tutor inbox</p>
      <h1>
        Review <em>status</em>
      </h1>
      <section className="account-card">
        <h2>Inbox</h2>
        {error && <p role="alert">{error}</p>}
        {!submission ? (
          <p>No review submission yet.</p>
        ) : (
          <>
            <p>
              Latest submission: {submission.submission_type} · {submission.status}
            </p>
            <p>
              {submission.admin_reason ||
                (pending
                  ? "Your profile is waiting for admin review. It will not be confirmed automatically."
                  : "No admin feedback yet.")}
            </p>
          </>
        )}
        {cooldown.blocked && (
          <p role="status">
            You can edit and resend in {Math.ceil(cooldown.remainingMs / 3600000)} hour(s).
          </p>
        )}
        <button
          type="button"
          className="btn dark"
          disabled={pending || cooldown.blocked}
          onClick={() => location.assign("/onboarding/tutor")}
        >
          Edit info & resend
        </button>
      </section>
    </main>
  );
}
