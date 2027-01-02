"use client";
import { Heart } from "lucide-react";
import { LessonPicker } from "../../lesson-picker";
import { Avatar, Undo, Skeleton } from "../../river-ui";

import { useEffect, useMemo, useState } from "react";
import RoleGate from "../../role-gate";
import {
  bookingErrorMessage,
  loadTutorCards,
  lockAndCreateBooking,
  readWeekly,
  toggleTutorLike,
  type TutorCard,
} from "../../booking";
import { supabase } from "../../supabase";

const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export default function StudentTutorPage() {
  return (
    <RoleGate allow="student">
      {(profile) => <TutorProfile studentId={profile.id} />}
    </RoleGate>
  );
}

function TutorProfile({ studentId }: { studentId: string }) {
  const [loading, setLoading] = useState(true);
  const [tutor, setTutor] = useState<TutorCard | null>(null);
  const [certs, setCerts] = useState<{ title: string }[]>([]);
  const [review, setReview] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const tutorId =
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("id") || "";

  useEffect(() => {
    if (!tutorId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void (async () => {
      try {
        const cards = await loadTutorCards(studentId);
        setTutor(cards.find((row) => row.id === tutorId) ?? null);
        const approved = await supabase()
          .from("tutor_certificates")
          .select("title")
          .eq("tutor_id", tutorId)
          .eq("status", "approved");
        if (approved.error) throw approved.error;
        setCerts(approved.data ?? []);
      } catch (cause) {
        setError(bookingErrorMessage(cause));
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId, tutorId]);

  const weekly = readWeekly(tutor?.availability);
  const slots = useMemo(() => {
    if (!weekly || !date) return [];
    const day = days[new Date(date + "T00:00:00").getDay()];
    return weekly[day] ?? [];
  }, [weekly, date]);

  const [undo, setUndo] = useState(false);
  const [liking, setLiking] = useState(false);
  async function like(revert = false) {
    if (!tutor) return;
    setLiking(true);
    try {
      const liked = await toggleTutorLike(studentId, tutor.id, tutor.liked);
      setTutor({ ...tutor, liked, likes: liked ? 1 : 0 });
      setUndo(!revert);
    } catch {
      setError("Could not update your liked tutors.");
    } finally {
      setLiking(false);
    }
  }

  async function submit() {
    if (!tutor || !date || !time) return;
    const slot = slots.find((item) => item.start === time);
    if (!slot) return;
    setBusy(true);
    setError("");
    try {
      const start = new Date(`${date}T${slot.start}:00`);
      const end = new Date(`${date}T${slot.end}:00`);
      const booking = await lockAndCreateBooking({
        tutorId: tutor.id,
        slotStart: start.toISOString(),
        slotEnd: end.toISOString(),
        location: place,
        notes,
      });
      location.assign("/student/schedules?booked=" + booking.id);
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <main className="account-shell frame">
        <Skeleton />
      </main>
    );
  if (!tutor)
    return (
      <main className="account-shell frame">
        <p>{error || "Tutor not found."}</p>
      </main>
    );

  const details = (
    <>
      {" "}
      <Avatar name={tutor.full_name || "Tutor"} src={tutor.avatar_url} />
      <p>{tutor.bio || "No bio yet."}</p>
      <p>{tutor.subjects.join(", ")}</p>
      <p>
        {tutor.hourly_rate?.toLocaleString() ?? "—"} {tutor.currency}
      </p>
      <p>
        Approved certificates:{" "}
        {certs.map((row) => row.title).join(", ") || "None yet"}
      </p>
      <p>
        Contact: {String(tutor.contact_details.text || "Shared after booking")}
      </p>
      <button
        type="button"
        className="btn heart"
        disabled={liking}
        aria-pressed={tutor.liked}
        onClick={() => void like()}
      >
        <Heart
          key={String(tutor.liked)}
          size={18}
          fill={tutor.liked ? "currentColor" : "none"}
        />
        {tutor.liked ? "Unlike" : "Like"}
      </button>
      <p>
        The slot is held while your tutor reviews your request. Pay after
        acceptance.
      </p>
    </>
  );
  return (
    <main className="account-shell frame river-entry tutor-details">
      <p className="account-kicker">Tutor profile</p>
      <h1>{tutor.full_name || "Tutor"}</h1>
      {undo && (
        <Undo
          message={
            tutor.liked ? "Tutor added to likes" : "Tutor removed from likes"
          }
          dismiss={() => setUndo(false)}
          undo={() => void like(true)}
        />
      )}

      <section className="booking-window">
        <h2>Book</h2>
        {error && <p role="alert">{error}</p>}
        {!weekly ? (
          <div className="booking-info">
            {details}
            <p>This tutor has not published a weekly schedule yet.</p>
          </div>
        ) : (
          <LessonPicker
            details={details}
            date={date}
            time={time}
            slotsFor={(key) =>
              key
                ? (
                    weekly[days[new Date(key + "T00:00:00").getDay()]] ?? []
                  ).map((slot) => ({
                    value: slot.start,
                    label: slot.start + "–" + slot.end,
                  }))
                : []
            }
            chooseDay={(key) => {
              setTime("");
              setDate(key);
            }}
            chooseTime={setTime}
            review={review}
            onReview={() => setReview(true)}
          >
            <label>
              Location
              <input value={place} onChange={(e) => setPlace(e.target.value)} />
            </label>
            <label>
              Notes (optional)
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            <div className="entry-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setReview(false)}
              >
                Back
              </button>
              <button
                type="button"
                className="btn dark"
                disabled={busy || !place || !date || !time}
                onClick={() => void submit()}
              >
                {busy ? "Locking slot…" : "Submit request"}
              </button>
            </div>
          </LessonPicker>
        )}
      </section>
    </main>
  );
}
