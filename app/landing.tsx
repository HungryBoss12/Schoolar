import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  Calculator,
  Headphones,
  LayoutGrid,
  Plus,
} from "lucide-react";
import type { Tutor } from "./model";

const subjectIcons: Record<string, typeof Atom> = {
  Mathematics: Calculator,
  Physics: Atom,
  English: BookOpen,
  IELTS: Headphones,
};
const questions = [
  [
    "How do I book a lesson?",
    "Choose a tutor, pick an available time and confirm your booking. Each lesson lasts one hour. You’ll find your bookings and your tutor’s contact details in your dashboard.",
  ],
  [
    "How do I pay my tutor?",
    "Each tutor lists an hourly rate on their profile. Agree on a payment method and meeting place directly with your tutor.",
  ],
  [
    "What should I bring to my first lesson?",
    "Pick one problem you got stuck on. Bring your attempt, even if it’s only a few lines, and mark where you lost track. Ask your tutor to watch you try a second example before the hour ends.",
  ],
  [
    "How can I check what I’ve learned?",
    "Close your notes and explain the idea in your own words. Write down any missing steps. Check those steps against your notes, then try a different problem without looking back.",
  ],
  [
    "Where can I find my IELTS mock seat?",
    "Sign in with the email you shared with your school. Open IELTS mock tests and check your room, time and seat. If your sitting is missing, ask the invigilator to check your email before seating closes.",
  ],
];
type Go = (page: "tutors" | "mocks" | "teach") => void;

export function Subjects({
  subjects,
  active,
  pick,
}: {
  subjects: string[];
  active: string;
  pick: (value: string) => void;
}) {
  return (
    <div className="picks" role="group" aria-label="Subject">
      {["", ...subjects].map((name) => {
        const Icon = !name
          ? LayoutGrid
          : Object.hasOwn(subjectIcons, name)
            ? subjectIcons[name]
            : BookOpen;
        return (
          <button
            key={name}
            aria-pressed={active === name}
            onClick={() => pick(name)}
          >
            <Icon size={16} />
            {name || "All subjects"}
          </button>
        );
      })}
    </div>
  );
}

export default function Landing({
  tutors,
  go,
  cards,
}: {
  tutors: Tutor[];
  go: Go;
  cards: (list: Tutor[]) => ReactNode;
}) {
  const [subject, pick] = useState("");
  const subjects = Array.from(new Set(tutors.map((t) => t.subject)));
  const active = subjects.includes(subject) ? subject : "";
  const list = tutors.filter((t) => !active || active === t.subject);
  return (
    <>
      <section className="discover">
        <div className="section-heading">
          <h2>Featured tutors</h2>
          <button onClick={() => go("tutors")}>
            View all tutors <ArrowRight size={17} />
          </button>
        </div>
        {subjects.length > 0 && (
          <Subjects subjects={subjects} active={active} pick={pick} />
        )}
        <div key={active} className="matches">
          {list.length ? (
            cards(list.slice(0, 4))
          ) : (
            <p>
              Tutor profiles will appear here once your school approves them.
            </p>
          )}
        </div>
      </section>
      <section className="handbook">
        <div>
          <span className="eyebrow">
            <BookOpen size={18} /> Student guide
          </span>
          <h2>Frequently asked questions</h2>
        </div>
        <div>
          {questions.map(([title, body]) => (
            <details key={title} name="questions">
              <summary>
                {title}
                <Plus size={21} />
              </summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="teach-banner">
        <div>
          <h2>Teach what you know.</h2>
          <p>
            Set your hourly rate and submit your certificate for school review.
          </p>
          <button className="btn primary" onClick={() => go("teach")}>
            Apply to teach <ArrowUpRight size={18} />
          </button>
        </div>
        <img
          src="/peer-lesson.webp"
          width="1080"
          height="720"
          loading="lazy"
          alt="A peer tutor explaining a problem in a notebook"
        />
      </section>
    </>
  );
}
