"use client";
import { useRailBadge } from "../workspace-nav";
import { Metric, Empty, Skeleton } from "../river-ui";
import { MessagesSquare, Clock3, ArrowRight, CalendarDays } from "lucide-react";

import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGate from "../role-gate";
import BookingStatus from "../booking-status";
import { loadBookings, type Booking } from "../booking";
import { supabase } from "../supabase";

export default function StudentPage() {
  return (
    <RoleGate allow="student">
      {(profile) => (
        <StudentDashboard studentId={profile.id} name={profile.full_name} />
      )}
    </RoleGate>
  );
}

function StudentDashboard({
  studentId,
  name,
}: {
  studentId: string;
  name: string | null;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [chats, setChats] = useState(0);
  const [ready, loaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        setBookings(await loadBookings());
        const { count } = await supabase()
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("student_id", studentId);
        setChats(count ?? 0);
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Could not load dashboard.",
        );
      }
    })().finally(() => loaded(true));
  }, [studentId]);

  const upcoming = bookings.filter((row) => row.status === "confirmed");
  const pending = bookings.filter((row) =>
    ["pending_tutor", "accepted"].includes(row.status),
  );

  useRailBadge("/student/schedules", pending.length);
  return (
    <main className="account-shell frame overview">
      <p className="account-kicker">Student · {name || "Dashboard"}</p>
      <h1>
        Tutoring <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!ready ? (
        <Skeleton />
      ) : (
        !error && (
          <>
            <section className="spotlight">
              <div>
                <h2>Find your next lesson</h2>
                <p>Compare subjects, availability and hourly rates.</p>
              </div>
              <Link className="btn dark" href="/student/tutors">
                Browse tutors <ArrowRight size={17} />
              </Link>
            </section>
            <div className="admin-kpis">
              <Metric label="Upcoming sessions" value={upcoming.length} />
              <Metric
                label="Pending requests"
                icon={Clock3}
                value={pending.length}
              />
              <Metric
                label="Conversations"
                icon={MessagesSquare}
                value={chats}
              />
            </div>
            <div className="activity-grid">
              {" "}
              <section className="account-card">
                <h2>Upcoming sessions</h2>
                {upcoming.length === 0 ? (
                  <Empty>No confirmed sessions yet.</Empty>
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
                <h2>Pending requests</h2>
                {pending.length === 0 ? (
                  <Empty>No pending requests.</Empty>
                ) : (
                  pending.map((row) => (
                    <p key={row.id} className="activity">
                      <CalendarDays size={20} />
                      {new Date(row.slot_start).toLocaleString()}{" "}
                      <BookingStatus booking={row} />
                      {row.status === "accepted" && (
                        <>
                          {" "}
                          <Link href={"/student/pay?id=" + row.id}>Pay</Link>
                        </>
                      )}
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
