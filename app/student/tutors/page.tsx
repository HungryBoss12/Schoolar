"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RoleGate from "../../role-gate";
import { Avatar, Undo, Empty, Skeleton, groupNumber } from "../../river-ui";
import { Heart, ArrowRight } from "lucide-react";
import {
  toggleTutorLike,
  loadTutorCards,
  readWeekly,
  type TutorCard,
} from "../../booking";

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
  const [ready, loaded] = useState(false);
  const [pending, wait] = useState(false);
  const [undo, setUndo] = useState<TutorCard | null>(null);
  async function like(tutor: TutorCard, revert = false) {
    if (pending) return;
    wait(true);
    setError("");
    try {
      const liked = await toggleTutorLike(studentId, tutor.id, tutor.liked);
      const updated = { ...tutor, liked };
      setTutors((all) => all.map((t) => (t.id === updated.id ? updated : t)));
      setUndo(revert ? null : updated);
    } catch {
      setError("Could not update your liked tutors. Try again.");
    } finally {
      wait(false);
    }
  }
  const [error, setError] = useState("");

  useEffect(() => {
    void loadTutorCards(studentId)
      .then(setTutors)
      .finally(() => loaded(true))
      .catch((cause) =>
        setError(
          cause instanceof Error ? cause.message : "Could not load tutors.",
        ),
      );
  }, [studentId]);

  const visible = useMemo(() => {
    const rateCap = Number(maxRate.replaceAll(" ", ""));
    return tutors
      .filter((tutor) =>
        subject
          ? tutor.subjects.some((item) =>
              item.toLowerCase().includes(subject.toLowerCase()),
            )
          : true,
      )
      .filter((tutor) =>
        maxRate && rateCap > 0 ? (tutor.hourly_rate ?? 0) <= rateCap : true,
      )
      .filter((tutor) => (likedOnly ? tutor.liked : true))
      .filter((tutor) =>
        availableOnly ? !!readWeekly(tutor.availability) : true,
      )
      .sort((a, b) => {
        if (sort === "likes") return Number(b.liked) - Number(a.liked);
        if (sort === "name")
          return (a.full_name || "").localeCompare(b.full_name || "");
        return (a.hourly_rate ?? 0) - (b.hourly_rate ?? 0);
      });
  }, [tutors, subject, maxRate, likedOnly, availableOnly, sort]);

  return (
    <main className="account-shell frame river-entry student-feed">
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
          <input
            inputMode="numeric"
            value={maxRate}
            onChange={(e) => setMaxRate(groupNumber(e.target.value))}
          />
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
      {!ready ? (
        <Skeleton />
      ) : !visible.length ? (
        <Empty>No published tutors match these filters.</Empty>
      ) : (
        <div
          className="tutor-feed"
          key={JSON.stringify([
            subject,
            maxRate,
            likedOnly,
            availableOnly,
            sort,
          ])}
        >
          {visible.map((tutor) => (
            <section className="account-card feed-item" key={tutor.id}>
              <div className="between">
                <Avatar
                  name={tutor.full_name || "Tutor"}
                  src={tutor.avatar_url}
                />
                <button
                  type="button"
                  className="heart"
                  disabled={pending}
                  aria-pressed={tutor.liked}
                  aria-label={
                    (tutor.liked ? "Unlike " : "Like ") + tutor.full_name
                  }
                  onClick={() => void like(tutor)}
                >
                  <Heart
                    key={String(tutor.liked)}
                    size={20}
                    fill={tutor.liked ? "currentColor" : "none"}
                  />
                </button>
              </div>
              <h2>{tutor.full_name || "Tutor"}</h2>
              <p className="subjects">
                {tutor.subjects.join(", ") || "No subjects listed"}
              </p>
              <p className="bio">{tutor.bio}</p>
              <strong>
                {tutor.hourly_rate?.toLocaleString() ?? "—"} {tutor.currency} /
                hr
              </strong>
              <Link className="btn dark" href={"/student/tutor?id=" + tutor.id}>
                View profile <ArrowRight size={16} />
              </Link>
            </section>
          ))}
        </div>
      )}
      {undo && (
        <Undo
          message={
            undo.liked ? "Tutor added to likes" : "Tutor removed from likes"
          }
          dismiss={() => setUndo(null)}
          undo={() => void like(undo, true)}
        />
      )}
    </main>
  );
}
