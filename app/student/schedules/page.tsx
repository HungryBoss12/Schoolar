"use client";
import { Empty } from "../../river-ui";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import BookingStatus from "../../booking-status";
import {
  bookingErrorMessage,
  cancelBooking,
  loadBookings,
  rescheduleBooking,
  type Booking,
} from "../../booking";

export default function StudentSchedulesPage() {
  return <RoleGate allow="student">{() => <Schedules />}</RoleGate>;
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

  const [editing, edit] = useState("");
  const [next, setNext] = useState("");
  async function reschedule(booking: Booking) {
    if (!next) return;
    const start = new Date(next);
    const end = new Date(
      start.getTime() +
        (new Date(booking.slot_end).getTime() -
          new Date(booking.slot_start).getTime()),
    );
    try {
      await rescheduleBooking(
        booking.id,
        start.toISOString(),
        end.toISOString(),
      );
      edit("");
      await refresh();
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <p className="account-kicker">Lessons</p>
      <h1>
        Your <em>schedules</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!bookings.length && !error && (
        <Empty>Your upcoming lessons will appear here.</Empty>
      )}
      {bookings.map((booking) => (
        <section className="account-card" key={booking.id}>
          <p>{new Date(booking.slot_start).toLocaleString()}</p>
          <BookingStatus booking={booking} />
          {["pending_tutor", "accepted", "confirmed"].includes(
            booking.status,
          ) && (
            <div className="entry-actions">
              <button type="button" onClick={() => void cancel(booking.id)}>
                Cancel
              </button>
              {booking.status === "confirmed" && (
                <button
                  type="button"
                  className="btn dark"
                  onClick={() => {
                    setNext("");
                    edit(booking.id);
                  }}
                >
                  Reschedule
                </button>
              )}
            </div>
          )}
          {editing === booking.id && (
            <form
              data-direction="forward"
              onSubmit={(e) => {
                e.preventDefault();
                void reschedule(booking);
              }}
            >
              <label>
                New start time
                <input
                  type="datetime-local"
                  value={next}
                  onChange={(e) => {
                    setNext(e.target.value);
                    setError("");
                  }}
                  required
                />
              </label>
              <div className="admin-actions">
                <button className="btn" type="button" onClick={() => edit("")}>
                  Go back
                </button>
                <button className="btn dark">Request change</button>
              </div>
            </form>
          )}
        </section>
      ))}
    </main>
  );
}
