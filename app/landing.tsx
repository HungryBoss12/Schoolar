import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  Calculator,
  Headphones,
  LayoutGrid,
  CalendarDays,
  PenLine,
  Mic,
  Plus,
} from "lucide-react";
import type { Tutor } from "./model";

const subjectIcons: Record<string, typeof Atom> = {
  Mathematics: Calculator,
  Physics: Atom,
  English: BookOpen,
  IELTS: Headphones,
};
export const exam = [
  [
    "Listening",
    "Listen to the recording played in the room. Enter your answers in the 40 numbered spaces and check the save indicator.",
  ],
  [
    "Reading",
    "Use the passages and questions provided by your invigilator. You can revisit any of the 40 answers until you submit or time runs out.",
  ],
  [
    "Writing",
    "Write your responses to both tasks in the separate text boxes. Your drafts save as you type. Submit once you’ve reviewed both responses.",
  ],
  [
    "Speaking",
    "Meet your examiner in person. Follow their prompts for the interview, individual talk and discussion.",
  ],
];
const guides = [
  [
    "Tutoring",
    "What to bring to your first lesson",
    "Pick one problem you got stuck on. Bring your attempt, even if it’s only a few lines, and mark where you lost track. Ask your tutor to watch you try a second example before the hour ends.",
  ],
  [
    "Study skills",
    "How to check your understanding",
    "Close your notes and explain the idea in your own words. Write down any missing steps. Check those steps against your notes, then try a different problem without looking back.",
  ],
  [
    "IELTS",
    "Before the mock starts",
    "Sign in with the email you shared with your school. Open IELTS mock tests and check your room, time and seat. If your sitting is missing, ask the invigilator to check your email before seating closes.",
  ],
];
type Go = (page: "tutors" | "mocks" | "teach") => void;

export default function Landing({
  tutors,
  go,
  cards,
}: {
  tutors: Tutor[];
  go: Go;
  cards: (list: Tutor[]) => ReactNode;
}) {
  const [part, setPart] = useState(0);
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
          <div className="picks">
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
      <section className="sitting-tour">
        <div>
          <span className="eyebrow">
            <CalendarDays size={17} /> School exams
          </span>
          <h2>IELTS mock tests</h2>
          <p>
            Check your assigned seat and take a timed mock at school. Your
            invigilator starts each section.
          </p>
          <button className="btn secondary" onClick={() => go("mocks")}>
            View my sittings <ArrowRight size={18} />
          </button>
        </div>
        <div className="exam-preview">
          <div className="exam-options">
            {exam.map(([name], i) => {
              const Icon = [Headphones, BookOpen, PenLine, Mic][i];
              return (
                <button
                  key={name}
                  aria-pressed={part === i}
                  onClick={() => setPart(i)}
                >
                  <Icon size={21} />
                  {name}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" key={part} className="part-copy">
            <strong>
              0{part + 1} &nbsp; / &nbsp; {exam[part][0]}
            </strong>
            <p>{exam[part][1]}</p>
          </div>
        </div>
      </section>
      <section className="handbook">
        <div>
          <span className="eyebrow">
            <BookOpen size={18} /> Student resources
          </span>
          <h2>Study guides</h2>
        </div>
        <div>
          {guides.map(([tag, title, body]) => (
            <details key={tag} name="guides">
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
          src="/study-2.webp"
          loading="lazy"
          alt="Two students working through an equation"
        />
      </section>
    </>
  );
}
