"use client";
import { WeeklyHours, hoursText } from "../../weekly-hours";
import type { WeeklyAvailability } from "../../booking";
import { motion } from "motion/react";
import { easeOutQuint } from "../../motion";
import { useQuiet } from "../../motion-ui";
import { groupNumber } from "../../river-ui";
import { Brand } from "../../workspace-nav";
import { useDirection } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import { cooldownState, loadCooldownHours, type Profile } from "../../profile";
import { supabase } from "../../supabase";

const steps = [
  "Name",
  "Subject of teaching",
  "Profile",
  "Certificates",
  "Hourly rate",
  "Availability / schedule",
  "Contact details",
  "Review everything",
  "Submit",
] as const;

type CertificateDraft = { title: string; file: File | null; file_url: string };

export default function TutorOnboardingPage() {
  return (
    <RoleGate allow={["onboarding", "tutor-inbox"]}>
      {(profile) => {
        if (profile.role !== "tutor") {
          location.replace("/onboarding/student");
          return null;
        }
        return <TutorStepper profile={profile} />;
      }}
    </RoleGate>
  );
}

function TutorStepper({ profile }: { profile: Profile }) {
  const [step, setStep] = useState(0);
  const direction = useDirection(step);
  const quiet = useQuiet();
  const [name, setName] = useState(profile.full_name ?? "");
  const [subjects, setSubjects] = useState(profile.subjects.join(", "));
  const [bio, setBio] = useState(profile.bio ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [avatarUrl] = useState(profile.avatar_url ?? "");
  const [misc, setMisc] = useState("");
  const [certificates, setCertificates] = useState<CertificateDraft[]>([
    { title: "", file: null, file_url: "" },
  ]);
  const [rate, setRate] = useState("");
  const [hours, setHours] = useState<WeeklyAvailability>({});
  const [availability, setAvailability] = useState("");
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldownHours, setCooldownHours] = useState(24);
  const [lastSubmitted, setLastSubmitted] = useState<string | null>(null);
  const reapply = profile.onboarding_completed;
  const subjectList = subjects
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  useEffect(() => {
    void (async () => {
      setCooldownHours(await loadCooldownHours());
      const { data } = await supabase()
        .from("tutor_profiles")
        .select(
          "hourly_rate, availability, misc_details, last_submitted_at, teaching_subjects",
        )
        .eq("user_id", profile.id)
        .maybeSingle();
      if (!data) return;
      if (data.hourly_rate != null) setRate(String(data.hourly_rate));
      if (data.teaching_subjects?.length)
        setSubjects(data.teaching_subjects.join(", "));
      if (data.availability && typeof data.availability === "object")
        setAvailability(JSON.stringify(data.availability));
      if (
        data.misc_details &&
        typeof data.misc_details === "object" &&
        "notes" in data.misc_details
      )
        setMisc(String((data.misc_details as { notes?: string }).notes ?? ""));
      setLastSubmitted(data.last_submitted_at);
      const certs = await supabase()
        .from("tutor_certificates")
        .select("title, file_url")
        .eq("tutor_id", profile.id);
      if (certs.data?.length)
        setCertificates(
          certs.data.map((row) => ({
            title: row.title,
            file: null,
            file_url: row.file_url,
          })),
        );
    })();
  }, [profile.id]);

  const cooldown = cooldownState(lastSubmitted, cooldownHours);

  function next() {
    setError("");
    if (step === 0 && !name.trim()) return setError("Enter your name.");
    if (step === 1 && subjectList.length === 0)
      return setError("Add at least one teaching subject.");
    if (step === 2 && !bio.trim()) return setError("Add profile details.");
    if (step === 3 && certificates.every((item) => !item.title.trim()))
      return setError("Add at least one certificate.");
    if (step === 4 && !(Number(rate.replaceAll(" ", "")) > 0))
      return setError("Enter an hourly rate.");
    if (step === 5 && !availability.trim())
      return setError("Add your availability.");
    if (step === 6 && !contact.trim()) return setError("Add contact details.");
    setStep((value) => Math.min(value + 1, steps.length - 1));
  }

  async function upload(bucket: string, file: File) {
    const path = `${profile.id}/${Date.now()}-${file.name.replaceAll(" ", "-")}`;
    const { error: uploadError } = await supabase()
      .storage.from(bucket)
      .upload(path, file, { upsert: true });
    if (uploadError) throw uploadError;
    return path;
  }

  async function submit() {
    if (reapply && cooldown.blocked) {
      setError("You can resend after the review cooldown ends.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let nextAvatar = avatarUrl;
      if (photo) nextAvatar = await upload("avatars", photo);
      const uploaded = [];
      for (const item of certificates) {
        if (!item.title.trim()) continue;
        let fileUrl = item.file_url;
        if (item.file) fileUrl = await upload("tutor-certificates", item.file);
        if (!fileUrl) throw Error("Each certificate needs a file.");
        uploaded.push({ title: item.title.trim(), file_url: fileUrl });
      }
      const profileUpdate = await supabase()
        .from("profiles")
        .update({
          full_name: name.trim(),
          subjects: subjectList,
          bio: bio.trim(),
          avatar_url: nextAvatar || null,
          contact_details: { text: contact.trim() },
          tutor_status: "unconfirmed",
          onboarding_completed: true,
        })
        .eq("id", profile.id);
      if (profileUpdate.error) throw profileUpdate.error;
      const tutorUpdate = await supabase()
        .from("tutor_profiles")
        .upsert({
          user_id: profile.id,
          teaching_subjects: subjectList,
          hourly_rate: Number(rate.replaceAll(" ", "")),
          currency: "UZS",
          availability: { text: availability.trim() },
          misc_details: { notes: misc.trim() },
          published: false,
        });
      if (tutorUpdate.error) throw tutorUpdate.error;
      await supabase()
        .from("tutor_certificates")
        .delete()
        .eq("tutor_id", profile.id)
        .eq("status", "pending");
      if (uploaded.length) {
        const certInsert = await supabase()
          .from("tutor_certificates")
          .insert(
            uploaded.map((item) => ({
              tutor_id: profile.id,
              title: item.title,
              file_url: item.file_url,
              status: "pending",
            })),
          );
        if (certInsert.error) throw certInsert.error;
      }
      const submission = await supabase()
        .from("tutor_review_submissions")
        .insert({
          tutor_id: profile.id,
          submission_type: reapply ? "reapply" : "onboarding",
          status: "pending",
        });
      if (submission.error) throw submission.error;
      location.assign("/tutor/inbox");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : cause && typeof cause === "object" && "message" in cause
            ? String((cause as { message: unknown }).message)
            : "Could not submit your tutor profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      className="account-shell frame access river-entry onboarding-entry"
      onInput={() => setError("")}
    >
      <Brand />
      <p className="account-kicker">Tutor onboarding</p>
      <h1>
        {reapply ? "Update and " : "Set up your "}
        <em>tutor profile</em>
      </h1>
      {reapply && cooldown.blocked && (
        <p role="status">
          You can resend in {Math.ceil(cooldown.remainingMs / 3600000)} hour(s).
        </p>
      )}
      <ol className="step-meta">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === step ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>
      <motion.section
        initial={
          quiet ? false : { opacity: 0, x: direction === "back" ? -4 : 4 }
        }
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.24, ease: easeOutQuint }}
        key={step}
        data-direction={direction}
        onInput={() => setError("")}
        className="account-card step-content"
      >
        <h2>{steps[step]}</h2>
        {error && <p role="alert">{error}</p>}
        {step === 0 && (
          <div className="entry-field">
            <label htmlFor="tutor-name">Name</label>
            <input
              id="tutor-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}
        {step === 1 && (
          <div className="entry-field">
            <label htmlFor="tutor-subjects">Subject of teaching</label>
            <input
              id="tutor-subjects"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
            />
          </div>
        )}
        {step === 2 && (
          <>
            <div className="entry-field">
              <label htmlFor="tutor-photo">Profile photo</label>
              <input
                id="tutor-photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="entry-field">
              <label htmlFor="tutor-bio">Profile details</label>
              <textarea
                id="tutor-bio"
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
            <div className="entry-field">
              <label htmlFor="tutor-misc">Misc details</label>
              <textarea
                id="tutor-misc"
                rows={3}
                value={misc}
                onChange={(e) => setMisc(e.target.value)}
              />
            </div>
          </>
        )}
        {step === 3 && (
          <div className="stack-fields">
            {certificates.map((item, index) => (
              <div key={index} className="entry-field">
                <label htmlFor={"cert-title-" + index}>Certificate title</label>
                <input
                  id={"cert-title-" + index}
                  value={item.title}
                  onChange={(e) =>
                    setCertificates((rows) =>
                      rows.map((row, rowIndex) =>
                        rowIndex === index
                          ? { ...row, title: e.target.value }
                          : row,
                      ),
                    )
                  }
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={(e) =>
                    setCertificates((rows) =>
                      rows.map((row, rowIndex) =>
                        rowIndex === index
                          ? { ...row, file: e.target.files?.[0] ?? null }
                          : row,
                      ),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setCertificates((rows) => [
                  ...rows,
                  { title: "", file: null, file_url: "" },
                ])
              }
            >
              Add another certificate
            </button>
          </div>
        )}
        {step === 4 && (
          <div className="entry-field">
            <label htmlFor="tutor-rate">Hourly rate (UZS)</label>
            <input
              id="tutor-rate"
              inputMode="decimal"
              value={groupNumber(rate)}
              onChange={(e) => setRate(e.target.value.replace(/[\s,-]/g, ""))}
            />
          </div>
        )}
        {step === 5 && (
          <div className="entry-field">
            <WeeklyHours value={hours} onChange={setHours} />
            <button
              type="button"
              className="text-action"
              disabled={!hoursText(hours)}
              onClick={() => {
                setAvailability(
                  [availability.trim(), hoursText(hours)]
                    .filter(Boolean)
                    .join("\n"),
                );
                setHours({});
              }}
            >
              Add hours to schedule
            </button>
            <label htmlFor="tutor-availability">Availability / schedule</label>
            <textarea
              id="tutor-availability"
              rows={4}
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            />
          </div>
        )}
        {step === 6 && (
          <div className="entry-field">
            <label htmlFor="tutor-contact">Contact details</label>
            <textarea
              id="tutor-contact"
              rows={4}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </div>
        )}
        {step >= 7 && (
          <dl className="review-list">
            <div>
              <dt>Name</dt>
              <dd>{name}</dd>
            </div>
            <div>
              <dt>Subjects</dt>
              <dd>{subjectList.join(", ")}</dd>
            </div>
            <div>
              <dt>Rate</dt>
              <dd>{rate} UZS</dd>
            </div>
            <div>
              <dt>Availability</dt>
              <dd>{availability}</dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>{contact}</dd>
            </div>
          </dl>
        )}
        <div className="entry-actions">
          {step > 0 && (
            <button type="button" onClick={() => setStep((value) => value - 1)}>
              Back
            </button>
          )}
          {step < 8 ? (
            <button type="button" className="btn dark" onClick={next}>
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="btn dark"
              disabled={busy || (reapply && cooldown.blocked)}
              onClick={() => void submit()}
            >
              {busy ? "Submitting…" : "Submit"}
            </button>
          )}
        </div>
      </motion.section>
    </main>
  );
}
