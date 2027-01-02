"use client";
import { SaveButton } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import BookingStatus from "../../booking-status";
import {
  loadBookings,
  readWeekly,
  type Booking,
  type WeeklyAvailability,
} from "../../booking";
import { supabase } from "../../supabase";

import { WeeklyHours } from "../../weekly-hours";

export default function TutorSchedulePage() {
  return (
    <RoleGate allow="tutor">
      {(profile) => <ScheduleEditor tutorId={profile.id} />}
    </RoleGate>
  );
}

function ScheduleEditor({ tutorId }: { tutorId: string }) {
  const [weekly, setWeekly] = useState<WeeklyAvailability>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const tutor = await supabase()
          .from("tutor_profiles")
          .select("availability")
          .eq("user_id", tutorId)
          .maybeSingle();
        if (tutor.error) throw tutor.error;
        setWeekly(readWeekly(tutor.data?.availability ?? {}) ?? {});
        setBookings(await loadBookings());
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Could not load schedule.",
        );
      }
    })();
  }, [tutorId]);

  async function save() {
    const { error: saveError } = await supabase()
      .from("tutor_profiles")
      .update({ availability: { weekly } })
      .eq("user_id", tutorId);
    if (saveError) setError(saveError.message);
    else setNotice("Availability saved.");
    return !saveError;
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Availability</p>
      <h1>
        Weekly <em>schedule</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && (
        <p className={notice.includes("saved.") ? "sr-only" : ""} role="status">
          {notice}
        </p>
      )}
      <section className="account-card river-entry hours-panel">
        <WeeklyHours value={weekly} onChange={setWeekly} />
        <SaveButton className="btn dark" save={save}>
          Save availability
        </SaveButton>
      </section>
      <section className="account-card">
        <h2>Locked and confirmed sessions</h2>
        {bookings
          .filter((row) =>
            ["pending_tutor", "accepted", "confirmed"].includes(row.status),
          )
          .map((row) => (
            <p key={row.id}>
              {new Date(row.slot_start).toLocaleString()}{" "}
              <BookingStatus booking={row} />
            </p>
          ))}
      </section>
    </main>
  );
}
