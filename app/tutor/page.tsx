"use client";
import { useRailBadge } from "../workspace-nav";
import { Metric, Empty, Skeleton } from "../river-ui";
import { MessagesSquare, Clock3, ArrowRight, CalendarDays } from "lucide-react";

import { useEffect, useState } from "react";
import RoleGate from "../role-gate";
import Link from "next/link";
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
  const [ready, loaded] = useState(false);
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
        setError(
          cause instanceof Error ? cause.message : "Could not load dashboard.",
        );
      }
    })().finally(() => loaded(true));
  }, [tutorId]);

  const pending = bookings.filter((row) => row.status === "pending_tutor");
  const upcoming = bookings.filter((row) => row.status === "confirmed");

  useRailBadge("/tutor/chats", unread);
  return (
    <main className="account-shell frame overview">
      <p className="account-kicker">Tutor</p>
      <h1>
        Confirmed <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!ready ? (
        <Skeleton />
      ) : (
        !error && (
          <>
            <section className="spotlight">
              <div>
                <h2>Review lesson requests</h2>
                <p>Published: {published ? "yes" : "no"}</p>
              </div>
              <Link className="btn dark" href="/tutor/chats">
                Open orders <ArrowRight size={17} />
              </Link>
            </section>
            <div className="admin-kpis">
              <Metric label="Upcoming sessions" value={upcoming.length} />
              <Metric
                label="Pending orders"
                icon={Clock3}
                value={pending.length}
              />
              <Metric
                label="Unread messages"
                icon={MessagesSquare}
                value={unread}
              />
            </div>
            <div className="activity-grid">
              {" "}
              <section className="account-card">
                <h2>Upcoming confirmed sessions</h2>
                {upcoming.length === 0 ? (
                  <Empty>No confirmed sessions.</Empty>
                ) : (
                  upcoming.map((row) => (
                    <p key={row.id} className="activity">
                      <CalendarDays size={20} />
                      {new Date(row.slot_start).toLocaleString()}{" "}
                      <BookingStatus booking={row} />
                    </p>
                  ))
                )}
              </section>
              <section className="account-card">
                <h2>Pending orders</h2>
                {!pending.length ? (
                  <Empty>No pending requests.</Empty>
                ) : (
                  pending.map((row) => (
                    <p className="activity" key={row.id}>
                      <CalendarDays size={20} />
                      {new Date(row.slot_start).toLocaleString()}{" "}
                      <BookingStatus booking={row} />
                    </p>
                  ))
                )}
              </section>
            </div>
          </>
        )
      )}
    </main>
  );
}
