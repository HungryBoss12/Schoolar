import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  Calculator,
  Headphones,
  GraduationCap,
  Clock3,
  Check,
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
export default function Landing({
  tutors,
  go,
  choose,
  children,
}: {
  tutors: Tutor[];
  go: (page: "tutors" | "mocks" | "teach") => void;
  choose: (subject: string) => void;
  children: ReactNode;
}) {
  const [part, setPart] = useState(0);
  const subjects = Array.from(new Set(tutors.map((t) => t.subject)));
  return (
    <>
      <section className="chapter about">
        <div className="photo-stack">
          <img src="/study-0.webp" alt="Two students studying together" />
          <div className="lesson-note">
            <Clock3 />
            <div>
              60 minutes<small>One-to-one lesson</small>
            </div>
          </div>
        </div>
        <div>
          <span className="kicker">About Schoolar</span>
          <h2>Learn with someone who’s been there</h2>
          <p>
            Bring a tricky assignment or a topic you want to revisit. Choose a
            student tutor whose experience, schedule and hourly rate work for
            you.
          </p>
          <ul>
            {[
              "Reviewed certificates",
              "Hourly rates upfront",
              "Flexible time slots",
              "Direct tutor contact",
            ].map((label) => (
              <li key={label}>
                <Check size={18} />
                {label}
              </li>
            ))}
          </ul>
          <button className="btn dark" onClick={() => go("tutors")}>
            Explore tutoring <ArrowRight size={18} />
          </button>
        </div>
      </section>
      {!!subjects.length && (
        <section className="chapter topics band">
          <div>
            <span className="kicker">Subjects</span>
            <h2>What would you like to learn?</h2>
          </div>
          <div className="tiles">
            {subjects.map((name) => {
              const Icon = Object.hasOwn(subjectIcons, name)
                ? subjectIcons[name]
                : GraduationCap;
              return (
                <button key={name} onClick={() => choose(name)}>
                  <span>
                    <Icon size={34} strokeWidth={1.5} />
                  </span>
                  {name}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section className="chapter faculty band">
        <div className="between title">
          <div>
            <span className="kicker">Peer tutoring</span>
            <h2>Meet your tutors</h2>
          </div>
          <button onClick={() => go("tutors")}>
            View all tutors <ArrowRight size={18} />
          </button>
        </div>
        {children}
      </section>
      <section className="chapter mock-tour">
        <div>
          <span className="kicker">School IELTS mocks</span>
          <h2>Inside the exam room</h2>
          <p>
            Your school assigns your seat. The invigilator starts each section
            and controls the timer.
          </p>
          <div className="exam-switch">
            {exam.map(([name], i) => (
              <button
                key={name}
                aria-pressed={i === part}
                onClick={() => setPart(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="exam-text" key={part} aria-live="polite">
            {exam[part][1]}
          </p>
          <button className="btn dark" onClick={() => go("mocks")}>
            View my sittings <ArrowRight size={18} />
          </button>
        </div>
        <img
          src="/study-3.webp"
          alt="Student writing during a supervised exam"
          loading="lazy"
        />
      </section>
      <section className="chapter guides band">
        <span className="kicker">Student resources</span>
        <h2>Study guides</h2>
        <div className="guide-grid">
          {guides.map(([tag, title, body], i) => (
            <details name="guides" key={tag}>
              <summary>
                <img
                  src={"/study-" + [0, 2, 1][i] + ".webp"}
                  loading="lazy"
                  alt=""
                />
                <small>{tag}</small>
                <h3>
                  {title}
                  <Plus size={22} />
                </h3>
              </summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="chapter join">
        <div>
          <h2>Share what you know</h2>
          <p>
            Set your hourly rate and submit a certificate for school review.
          </p>
        </div>
        <button className="btn dark" onClick={() => go("teach")}>
          Apply to tutor <ArrowUpRight size={19} />
        </button>
      </section>
    </>
  );
}
