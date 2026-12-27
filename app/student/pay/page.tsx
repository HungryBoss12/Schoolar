"use client";

import { useEffect, useState } from "react";
import RoleGate from "../../role-gate";
import BookingStatus from "../../booking-status";
import {
  bookingErrorMessage,
  confirmBookingPayment,
  loadBookings,
  type Booking,
} from "../../booking";
import { supabase } from "../../supabase";

export default function StudentPayPage() {
  return <RoleGate allow="student">{() => <PayPanel />}</RoleGate>;
}

function PayPanel() {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const bookingId =
    typeof window === "undefined"
      ? ""
      : new URLSearchParams(location.search).get("id") || "";

  useEffect(() => {
    void loadBookings()
      .then((rows) =>
        setBooking(rows.find((row) => row.id === bookingId) ?? null),
      )
      .catch((cause) => setError(bookingErrorMessage(cause)));
  }, [bookingId]);

  async function payOther() {
    if (!booking) return;
    try {
      await confirmBookingPayment(booking.id, "other");
      location.assign("/student/schedules");
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  async function payClick() {
    if (!booking) return;
    try {
      const session = await supabase().auth.getSession();
      const prepared = await fetch("/api/click/prepare", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (session.data.session?.access_token || ""),
        },
        body: JSON.stringify({
          bookingId: booking.id,
          returnUrl: location.origin + "/student/pay?id=" + booking.id,
        }),
      });
      const payload = (await prepared.json()) as {
        mode?: string;
        checkoutUrl?: string;
        confirmed?: boolean;
        error?: string;
      };
      if (!prepared.ok)
        throw new Error(payload.error || "Click is unavailable.");
      if (payload.mode === "stub" && payload.confirmed) {
        location.assign("/student/schedules");
        return;
      }
      if (payload.checkoutUrl) location.assign(payload.checkoutUrl);
    } catch (cause) {
      setError(bookingErrorMessage(cause));
    }
  }

  return (
    <main className="account-shell frame">
      <h1>
        Payment <em>step</em>
      </h1>
      <section className="account-card">
        {error && <p role="alert">{error}</p>}
        {!booking ? (
          <p>Booking not found.</p>
        ) : booking.status !== "accepted" ? (
          <p>Payment unlocks only after the tutor accepts this request.</p>
        ) : (
          <>
            <BookingStatus booking={booking} />
            <button
              type="button"
              className="btn dark"
              onClick={() => void payClick()}
            >
              Via Click
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void payOther()}
            >
              Via other
            </button>
          </>
        )}
      </section>
    </main>
  );
}
