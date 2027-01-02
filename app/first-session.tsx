import { SectionAction } from "./landing";
import { Fill } from "./motion-ui";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  BookOpen,
  GraduationCap,
  CalendarDays,
  Search,
  Heart,
  Clock3,
  BadgeCheck,
  FilePenLine,
  UserRoundPlus,
} from "lucide-react";
import type { State } from "./model";
import { progress, remember, type Choice } from "./entry";

export function IntentStep({ choose }: { choose: (c: Choice) => void }) {
  const [picked, pick] = useState<Choice>();
  return (
    <section className="intent-step">
      <h1>
        What brings you to <em>Schoolar?</em>
      </h1>
      <p>You can learn and teach with the same account.</p>
      <div
        className="intent-options"
        role="group"
        aria-label="Choose a starting point"
      >
        {(["student", "tutor"] as const).map((role) => {
          const student = role === "student",
            Icon = student ? BookOpen : GraduationCap;
          return (
            <button
              key={role}
              aria-pressed={picked === role}
              onClick={() => pick(role)}
            >
              <Icon aria-hidden size={28} />
              <span>
                <strong>
                  {student ? "Find a tutor" : "Teach other students"}
                </strong>
                <span>
                  {student
                    ? "Book one-on-one lessons with verified peer tutors."
                    : "Apply to tutor and set your own hourly rate."}
                </span>
              </span>
              <span className="option-check">
                {picked === role && <Check size={16} />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="entry-actions">
        <button onClick={() => choose("skip")}>Skip for now</button>
        {picked && (
          <button className="btn mint" onClick={() => choose(picked)}>
            {picked === "student" ? "Go to dashboard" : "Start application"}
            <ArrowRight size={18} />
          </button>
        )}
      </div>
    </section>
  );
}

export function FirstLesson({
  state,
  browse,
}: {
  state: State;
  browse: (savedOnly: boolean) => void;
}) {
  const id = state.user!.id;
  const [prefs, set] = useState(() => progress(id));
  const booked = state.lessons.some((l) => !l.teaching);
  const saved = !!state.favorites.length;
  const steps = [
    { label: "Find a tutor", done: !!prefs.visited || booked || saved },
    { label: "Save a tutor you like", done: saved },
    { label: "Book your first lesson", done: booked },
  ];
  const count = steps.filter((s) => s.done).length;
  if (prefs.choice !== "student" || prefs.dismissed || state.user?.admin)
    return null;
  return (
    <div className="panel first-lesson">
      <div className="between">
        <h3>Get started</h3>
        <button
          onClick={() => {
            remember(id, { dismissed: true });
            set({ ...prefs, dismissed: true });
          }}
        >
          Dismiss
        </button>
      </div>
      <div className="progress-label" role="status">
        {count} of 3 complete
      </div>
      <div className="entry-progress">
        <Fill inline fraction={count / 3} />
      </div>
      <ol>
        {steps.map(({ label, done }, i) => (
          <li key={label}>
            <span aria-hidden>{done ? <Check size={16} /> : i + 1}</span>
            {done ? (
              <span>{label} · Done</span>
            ) : (
              <button onClick={() => browse(i === 2 && saved)}>
                {label} <ArrowRight size={16} />
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EmptyState({
  kind,
  action,
}: {
  kind: "saved" | "filtered" | "lessons" | "roster";
  action: () => void;
}) {
  const info = {
    saved: [
      Heart,
      "No saved tutors yet",
      "Use the heart on a tutor’s profile to keep it here.",
      "Browse tutors",
    ],
    filtered: [
      Search,
      "No tutors found",
      "Try a different subject or clear your search and filters.",
      "Reset filters",
    ],
    lessons: [
      CalendarDays,
      "No lessons booked yet",
      "Your lesson times and tutor contact details will appear here after booking.",
      "Find a tutor",
    ],
    roster: [
      GraduationCap,
      "No tutor profiles yet",
      "Tutor profiles will appear here once approved.",
      "Become a tutor",
    ],
  } as const;
  const [Icon, title, copy, label] = info[kind];
  return (
    <div
      className={
        "panel entry-empty" + (kind === "lessons" ? "" : " roster-empty")
      }
    >
      <Icon size={28} aria-hidden />
      <h3>{title}</h3>
      <p>{copy}</p>
      {kind === "lessons" ? (
        <button className="btn dark" onClick={action}>
          {label}
          <ArrowRight size={17} />
        </button>
      ) : (
        <SectionAction onClick={action}>
          {label}
          <ArrowRight size={17} />
        </SectionAction>
      )}
    </div>
  );
}

export function TeachGate({
  start,
}: {
  start: (mode: "login" | "signup") => void;
}) {
  return (
    <section className="teach-gate">
      <div>
        <h1>
          Become a <em>tutor</em>
        </h1>
        <p>
          Teach one-hour lessons in a subject you know. You set your rate.
          Students pay with Click or directly after you accept.
        </p>
        <div className="entry-actions">
          <button onClick={() => start("login")}>
            I already have an account
          </button>
          <SectionAction onClick={() => start("signup")}>
            Create a tutor account <ArrowRight size={18} />
          </SectionAction>
        </div>
      </div>
      <ol className="panel">
        <li>
          <UserRoundPlus />
          <div>
            <strong>Create an account or log in</strong>
            <p>You can use your existing student account.</p>
          </div>
        </li>
        <li>
          <FilePenLine />
          <div>
            <strong>Fill in your tutor application</strong>
            <p>Share your certificate link, rate and available hours.</p>
          </div>
        </li>
        <li>
          <BadgeCheck />
          <div>
            <strong>Get your certificate reviewed</strong>
            <p>
              A Platform Admin checks your certificate before your profile
              appears in Find tutors.
            </p>
          </div>
        </li>
      </ol>
    </section>
  );
}

export function ApplicationStatus({
  application,
  reapply,
}: {
  application: State["applications"][number];
  reapply: () => void;
}) {
  const { status, subject, certificate } = application;
  const pending = status === "pending",
    approved = status === "approved";
  const Icon = pending ? Clock3 : approved ? BadgeCheck : FilePenLine;
  return (
    <div className="panel application-status" role="status">
      <Icon size={26} aria-hidden />
      <h3>
        {pending
          ? "Application pending review"
          : approved
            ? "Application approved"
            : "Application declined"}
      </h3>
      <strong>
        {subject} · {certificate}
      </strong>
      <p>
        {pending
          ? "A Platform Admin will check your certificate and verification link. Your profile will appear in Find tutors once approved."
          : approved
            ? "Students can now find your profile and book your available hours. Check My lessons for bookings."
            : "Your profile hasn’t been published. Check your certificate details and verification link before applying again."}
      </p>
      {!pending && !approved && (
        <button className="btn dark" onClick={reapply}>
          Reapply
        </button>
      )}
    </div>
  );
}
