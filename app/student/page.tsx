"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import RoleGate from "../role-gate";
import WorkspaceNav from "../workspace-nav";
import BookingStatus from "../booking-status";
import { loadBookings, type Booking } from "../booking";
import { supabase } from "../supabase";

export default function StudentPage() {
  return (
    <RoleGate allow="student">
      {(profile) => <StudentDashboard studentId={profile.id} name={profile.full_name} />}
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
        setError(cause instanceof Error ? cause.message : "Could not load dashboard.");
      }
    })();
  }, [studentId]);

  const upcoming = bookings.filter((row) => row.status === "confirmed");
  const pending = bookings.filter((row) =>
    ["pending_tutor", "accepted"].includes(row.status),
  );

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="student" />
      <p className="account-kicker">Student</p>
      <h1>
        Tutoring <em>workspace</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card">
        <h2>Dashboard</h2>
        <p>{name || "Your profile"} · {chats} conversation(s)</p>
        <Link href="/student/tutors">Browse tutors</Link>
      </section>
      <section className="account-card">
        <h2>Upcoming sessions</h2>
        {upcoming.length === 0 ? <p>No confirmed sessions yet.</p> : upcoming.map((row) => (
          <p key={row.id}>
            {new Date(row.slot_start).toLocaleString()} <BookingStatus booking={row} />
          </p>
        ))}
      </section>
      <section className="account-card">
        <h2>Pending requests</h2>
        {pending.length === 0 ? <p>No pending requests.</p> : pending.map((row) => (
          <p key={row.id}>
            {new Date(row.slot_start).toLocaleString()} <BookingStatus booking={row} />
            {row.status === "accepted" && (
              <>
                {" "}
                <Link href={"/student/pay?id=" + row.id}>Pay</Link>
              </>
            )}
          </p>
        ))}
      </section>
    </main>
  );
}
