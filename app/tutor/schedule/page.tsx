"use client";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import WorkspaceNav from "../../workspace-nav";
import BookingStatus from "../../booking-status";
import { loadBookings, readWeekly, type Booking, type WeeklyAvailability } from "../../booking";
import { supabase } from "../../supabase";

const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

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
        setError(cause instanceof Error ? cause.message : "Could not load schedule.");
      }
    })();
  }, [tutorId]);

  function addSlot(day: string) {
    setWeekly((current) => ({
      ...current,
      [day]: [...(current[day] ?? []), { start: "10:00", end: "11:00" }],
    }));
  }

  async function save() {
    const { error: saveError } = await supabase()
      .from("tutor_profiles")
      .update({ availability: { weekly } })
      .eq("user_id", tutorId);
    if (saveError) setError(saveError.message);
    else setNotice("Availability saved.");
  }

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="tutor" />
      <h1>
        Weekly <em>schedule</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="account-card">
        {days.map((day) => (
          <div key={day}>
            <h2>{day}</h2>
            {(weekly[day] ?? []).map((slot, index) => (
              <p key={day + index}>
                <input
                  value={slot.start}
                  onChange={(e) =>
                    setWeekly((current) => ({
                      ...current,
                      [day]: (current[day] ?? []).map((item, itemIndex) =>
                        itemIndex === index ? { ...item, start: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  value={slot.end}
                  onChange={(e) =>
                    setWeekly((current) => ({
                      ...current,
                      [day]: (current[day] ?? []).map((item, itemIndex) =>
                        itemIndex === index ? { ...item, end: e.target.value } : item,
                      ),
                    }))
                  }
                />
              </p>
            ))}
            <button type="button" onClick={() => addSlot(day)}>
              Add slot
            </button>
          </div>
        ))}
        <button type="button" className="btn dark" onClick={() => void save()}>
          Save availability
        </button>
      </section>
      <section className="account-card">
        <h2>Locked and confirmed sessions</h2>
        {bookings
          .filter((row) => ["pending_tutor", "accepted", "confirmed"].includes(row.status))
          .map((row) => (
            <p key={row.id}>
              {new Date(row.slot_start).toLocaleString()} <BookingStatus booking={row} />
            </p>
          ))}
      </section>
    </main>
  );
}
