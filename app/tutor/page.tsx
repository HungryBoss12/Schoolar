"use client";

import { useEffect, useState } from "react";
import RoleGate from "../role-gate";
import WorkspaceNav from "../workspace-nav";
import BookingStatus from "../booking-status";
import { loadBookings, type Booking } from "../booking";
import { supabase } from "../supabase";

export default function TutorPage() {
  return (
    <RoleGate allow="tutor">
      {(profile) => <TutorDashboard tutorId={profile.id} />}
    </RoleGate>
  );
}

function TutorDashboard({ tutorId }: { tutorId: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [published, setPublished] = useState(false);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        setBookings(await loadBookings());
        const tutor = await supabase()
          .from("tutor_profiles")
          .select("published")
          .eq("user_id", tutorId)
          .maybeSingle();
        if (tutor.error) throw tutor.error;
        setPublished(!!tutor.data?.published);
        const conversations = await supabase()
          .from("conversations")
          .select("id")
          .eq("tutor_id", tutorId);
        if (conversations.error) throw conversations.error;
        const ids = (conversations.data ?? []).map((row) => row.id);
        if (!ids.length) return;
        const messages = await supabase()
          .from("messages")
          .select("id", { count: "exact", head: true })
          .in("conversation_id", ids)
          .is("read_at", null)
          .neq("sender_id", tutorId);
        if (messages.error) throw messages.error;
        setUnread(messages.count ?? 0);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not load dashboard.");
      }
    })();
  }, [tutorId]);

  const pending = bookings.filter((row) => row.status === "pending_tutor");
  const upcoming = bookings.filter((row) => row.status === "confirmed");

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="tutor" />
      <p className="account-kicker">Tutor</p>
      <h1>
        Confirmed <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        <p>Published: {published ? "yes" : "no"}</p>
        <p>Pending orders: {pending.length}</p>
        <p>Unread messages: {unread}</p>
      </section>
      <section className="account-card">
        <h2>Upcoming confirmed sessions</h2>
        {upcoming.length === 0 ? <p>No confirmed sessions.</p> : upcoming.map((row) => (
          <p key={row.id}>
            {new Date(row.slot_start).toLocaleString()} <BookingStatus booking={row} />
          </p>
        ))}
      </section>
    </main>
  );
}
