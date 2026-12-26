"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RoleGate from "../../role-gate";
import WorkspaceNav from "../../workspace-nav";
import { loadTutorCards, readWeekly, type TutorCard } from "../../booking";

export default function StudentTutorsPage() {
  return (
    <RoleGate allow="student">
      {(profile) => <TutorFeed studentId={profile.id} />}
    </RoleGate>
  );
}

function TutorFeed({ studentId }: { studentId: string }) {
  const [tutors, setTutors] = useState<TutorCard[]>([]);
  const [subject, setSubject] = useState("");
  const [maxRate, setMaxRate] = useState("");
  const [likedOnly, setLikedOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState("rate");
  const [error, setError] = useState("");

  useEffect(() => {
    void loadTutorCards(studentId)
      .then(setTutors)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Could not load tutors."),
      );
  }, [studentId]);

  const visible = useMemo(() => {
    const rateCap = Number(maxRate);
    return tutors
      .filter((tutor) =>
        subject
          ? tutor.subjects.some((item) =>
              item.toLowerCase().includes(subject.toLowerCase()),
            )
          : true,
      )
      .filter((tutor) => (maxRate && rateCap > 0 ? (tutor.hourly_rate ?? 0) <= rateCap : true))
      .filter((tutor) => (likedOnly ? tutor.liked : true))
      .filter((tutor) => (availableOnly ? !!readWeekly(tutor.availability) : true))
      .sort((a, b) => {
        if (sort === "likes") return Number(b.liked) - Number(a.liked);
        if (sort === "name") return (a.full_name || "").localeCompare(b.full_name || "");
        return (a.hourly_rate ?? 0) - (b.hourly_rate ?? 0);
      });
  }, [tutors, subject, maxRate, likedOnly, availableOnly, sort]);

  return (
    <main className="account-shell frame">
      <WorkspaceNav role="student" />
      <p className="account-kicker">Student</p>
      <h1>
        Find a <em>tutor</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      <section className="account-card workspace-filters">
        <label>
          Subject
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label>
          Max hourly rate
          <input value={maxRate} onChange={(e) => setMaxRate(e.target.value)} />
        </label>
        <label>
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="rate">Hourly rate</option>
            <option value="likes">Likes</option>
            <option value="name">Name</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={likedOnly}
            onChange={(e) => setLikedOnly(e.target.checked)}
          />{" "}
          Liked only
        </label>
        <label>
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
          />{" "}
          Has weekly availability
        </label>
      </section>
      <div className="tutor-feed">
        {visible.length === 0 ? (
          <section className="account-card">
            <p>No published tutors match these filters.</p>
          </section>
        ) : (
          visible.map((tutor) => (
            <section className="account-card" key={tutor.id}>
              <h2>{tutor.full_name || "Tutor"}</h2>
              <p>{tutor.subjects.join(", ") || "No subjects listed"}</p>
              <p>
                {tutor.hourly_rate ?? "—"} {tutor.currency}
              </p>
              <Link href={"/student/tutor?id=" + tutor.id}>View profile</Link>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
