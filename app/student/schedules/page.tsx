"use client";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import WorkspaceNav from "../../workspace-nav";
import BookingStatus from "../../booking-status";
import {
  bookingErrorMessage,
  cancelBooking,
  loadBookings,
  rescheduleBooking,
  type Booking,
} from "../../booking";

export default function StudentSchedulesPage() {
  return (
    <RoleGate allow="student">
      {() => <Schedules />}
    </RoleGate>
  );
}

function Schedules() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState("");

  async function refresh() {
    setBookings(await loadBookings());
  }

  useEffect(() => {
    void refresh().catch((cause) => setError(bookingErrorMessage(cause)));
  }, []);

  async function cancel(id: string) {
    try {
      await cancelBooking(id, "Cancelled by student");
      await refresh();
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  async function reschedule(booking: Booking) {
    const next = prompt("New start time (YYYY-MM-DDTHH:MM)");
    if (!next) return;
    const start = new Date(next);
    const end = new Date(start.getTime() + (new Date(booking.slot_end).getTime() - new Date(booking.slot_start).getTime()));
    try {
      await rescheduleBooking(booking.id, start.toISOString(), end.toISOString());
      await refresh();
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="student" />
      <h1>
        Your <em>schedules</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {bookings.map((booking) => (
        <section className="account-card" key={booking.id}>
          <p>{new Date(booking.slot_start).toLocaleString()}</p>
          <BookingStatus booking={booking} />
          {["pending_tutor", "accepted", "confirmed"].includes(booking.status) && (
            <div className="entry-actions">
              <button type="button" onClick={() => void cancel(booking.id)}>
                Cancel
              </button>
              {booking.status === "confirmed" && (
                <button type="button" className="btn dark" onClick={() => void reschedule(booking)}>
                  Reschedule
                </button>
              )}
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
