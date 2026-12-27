"use client";
import { Brand } from "../../workspace-nav";
import { useDirection } from "../../river-ui";

import { useState } from "react";
import RoleGate from "../../role-gate";
import { supabase } from "../../supabase";

const steps = [
  "Name & Surname",
  "Subjects",
  "Profile details",
  "Review",
  "Submit",
] as const;

export default function StudentOnboardingPage() {
  return (
    <RoleGate allow="onboarding">
      {(profile) => {
        if (profile.role !== "user") {
          location.replace("/onboarding/tutor");
          return null;
        }
        return <StudentStepper userId={profile.id} />;
      }}
    </RoleGate>
  );
}

function StudentStepper({ userId }: { userId: string }) {
  const [step, setStep] = useState(0);
  const direction = useDirection(step);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [subjects, setSubjects] = useState("");
  const [bio, setBio] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const subjectList = subjects
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  function next() {
    setError("");
    if (step === 0 && (!first.trim() || !last.trim())) {
      setError("Enter your name and surname.");
      return;
    }
    if (step === 1 && subjectList.length === 0) {
      setError("Add at least one subject.");
      return;
    }
    if (step === 2 && !bio.trim()) {
      setError("Add a short profile description.");
      return;
    }
    setStep((value) => Math.min(value + 1, steps.length - 1));
  }

  async function submit() {
    setBusy(true);
    setError("");
    const { error: saveError } = await supabase()
      .from("profiles")
      .update({
        full_name: `${first.trim()} ${last.trim()}`,
        subjects: subjectList,
        bio: bio.trim(),
        onboarding_completed: true,
      })
      .eq("id", userId);
    setBusy(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    location.assign("/student");
  }

  return (
    <main className="account-shell frame access" onInput={() => setError("")}>
      <Brand />
      <p className="account-kicker">Student onboarding</p>
      <h1>
        Set up your <em>profile</em>
      </h1>
      <ol className="step-meta">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>
      <section
        key={step}
        data-direction={direction}
        onInput={() => setError("")}
        className="account-card step-content"
      >
        <h2>{steps[step]}</h2>
        {error && <p role="alert">{error}</p>}
        {step === 0 && (
          <>
            <div className="entry-field">
              <label htmlFor="student-first">Name</label>
              <input
                id="student-first"
                value={first}
                onChange={(e) => setFirst(e.target.value)}
              />
            </div>
            <div className="entry-field">
              <label htmlFor="student-last">Surname</label>
              <input
                id="student-last"
                value={last}
                onChange={(e) => setLast(e.target.value)}
              />
            </div>
          </>
        )}
        {step === 1 && (
          <div className="entry-field">
            <label htmlFor="student-subjects">Subjects</label>
            <input
              id="student-subjects"
              placeholder="IELTS, Mathematics"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
            />
          </div>
        )}
        {step === 2 && (
          <div className="entry-field">
            <label htmlFor="student-bio">Profile details</label>
            <textarea
              id="student-bio"
              rows={5}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        )}
        {step >= 3 && (
          <dl className="review-list">
            <div>
              <dt>Name</dt>
              <dd>
                {first} {last}
              </dd>
            </div>
            <div>
              <dt>Subjects</dt>
              <dd>{subjectList.join(", ")}</dd>
            </div>
            <div>
              <dt>Profile details</dt>
              <dd>{bio}</dd>
            </div>
          </dl>
        )}
        <div className="entry-actions">
          {step > 0 && (
            <button type="button" onClick={() => setStep((value) => value - 1)}>
              Back
            </button>
          )}
          {step < 4 ? (
            <button type="button" className="btn dark" onClick={next}>
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="btn dark"
              disabled={busy}
              onClick={() => void submit()}
            >
              {busy ? "Submitting…" : "Submit"}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
