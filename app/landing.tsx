import { Selection } from "./metal";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  Calculator,
  Headphones,
  GraduationCap,
  ClipboardCheck,
  Check,
  RotateCcw,
  LayoutGrid,
  Plus,
} from "lucide-react";
import { Headline, Fill } from "./motion-ui";
import { EmptyState } from "./first-session";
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
    "Each tutor lists an hourly rate. After the tutor accepts, pay with Click or mark a direct payment.",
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
    "How do I sit an IELTS or SAT mock?",
    "Sign in with a tester account, then enter the test code from your admin. IELTS runs Listening, Reading, and Writing. Digital SAT runs EBRW M1, EBRW M2, Math M1, and Math M2.",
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
            {active === name && <Selection id="subject" />}
            <Icon size={16} />
            {name || "All subjects"}
          </button>
        );
      })}
    </div>
  );
}

const lessonSteps = [
  [
    "Choose a verified tutor",
    "Platform Admins approve tutors. Compare subjects, certificates, and hourly rates on each profile.",
  ],
  [
    "Lock a one-hour slot",
    "Pick an available time. The slot stays held while the tutor reviews the booking.",
  ],
  [
    "Pay and message",
    "After acceptance, pay with Click or directly. Use 1:1 chat for the lesson details.",
  ],
];

function LessonGuide({ go }: { go: Go }) {
  return (
    <section className="lesson-guide" aria-labelledby="lesson-heading">
      <img
        data-reveal=""
        src="/library-lesson.webp"
        width="1254"
        height="1254"
        loading="lazy"
        alt="Two students working through a problem in the school library"
      />
      <div>
        <div data-reveal="">
          <span className="eyebrow">
            <GraduationCap size={19} /> Peer tutoring
          </span>
          <h2 id="lesson-heading">
            <Headline>
              Your first <em>lesson</em>
            </Headline>
          </h2>
        </div>
        <ol>
          {lessonSteps.map(([title, body], i) => (
            <li key={title} data-reveal="">
              <span aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <button className="btn mint" onClick={() => go("tutors")}>
          Compare tutors <ArrowRight size={19} />
        </button>
      </div>
    </section>
  );
}

const examPrep = [
  "Sign in with your tester account.",
  "Enter the IELTS or SAT test code.",
  "Finish each timed section before the server timer ends.",
];
const checklistKey = "schoolar:mock-checklist:v1";

function ExamGuide({ go }: { go: Go }) {
  const [checked, setChecked] = useState<number[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(checklistKey) ?? "[]");
      if (Array.isArray(saved)) {
        setChecked(examPrep.map((_, i) => i).filter((i) => saved.includes(i)));
      }
    } catch {
      // The checklist also works when storage is disabled.
    }
  }, []);
  function update(next: number[]) {
    setChecked(next);
    try {
      sessionStorage.setItem(checklistKey, JSON.stringify(next));
    } catch {
      // Keep progress in memory for this visit.
    }
  }
  return (
    <section className="exam-guide" aria-labelledby="exam-heading">
      <div data-reveal="">
        <span className="eyebrow">
          <Headphones size={18} /> IELTS and SAT mocks
        </span>
        <h2 id="exam-heading">
          <Headline>
            Ready for <em>exam day?</em>
          </Headline>
        </h2>
        <p>
          Sign in as a tester and enter the code for a live sitting. IELTS
          covers Listening, Reading, and Writing. Digital SAT covers EBRW M1,
          EBRW M2, Math M1, and Math M2.
        </p>
        <button className="btn mint" onClick={() => go("mocks")}>
          Open mock tests <ArrowUpRight size={19} />
        </button>
      </div>
      <div
        className="prep"
        data-reveal=""
        role="group"
        aria-labelledby="prep-heading"
      >
        <div className="prep-heading">
          <ClipboardCheck aria-hidden size={22} />
          <h3 id="prep-heading">Mock checklist</h3>
          <span key={checked.length} role="status">
            {checked.length} of {examPrep.length}
          </span>
        </div>
        <div className="prep-track" aria-hidden="true">
          <Fill fraction={checked.length / examPrep.length} />
        </div>
        {examPrep.map((task, i) => (
          <label key={task}>
            <input
              type="checkbox"
              checked={checked.includes(i)}
              onChange={(e) =>
                update(
                  e.target.checked
                    ? [...checked, i]
                    : checked.filter((n) => n !== i),
                )
              }
            />
            <span aria-hidden="true">
              <Check size={16} strokeWidth={3} />
            </span>
            {task}
          </label>
        ))}
        <button
          className="prep-reset"
          onClick={() => update([])}
          disabled={!checked.length}
        >
          <RotateCcw size={15} />
          Reset checklist
        </button>
      </div>
    </section>
  );
}

export function MockDesk() {
  const [exam, select] = useState("IELTS");
  return (
    <section className="exam-guide" aria-labelledby="mock-desk-heading">
      <div>
        <span className="eyebrow">
          <Headphones size={18} /> Tester entry
        </span>
        <h2 id="mock-desk-heading">
          <Headline>
            Sit a timed <em>mock</em>
          </Headline>
        </h2>
        <p>
          Testers sign in, then enter the code for an IELTS or Digital SAT
          sitting. Timers run on the server. IELTS Writing is reviewed after
          submit. SAT objective answers score when you submit.
        </p>
        <button className="btn mint" onClick={() => location.assign("/login")}>
          Sign in to enter a code <ArrowRight size={19} />
        </button>
      </div>
      <div className="prep">
        <div className="prep-heading">
          <ClipboardCheck aria-hidden size={22} />
          <h3>What the sitting includes</h3>
        </div>
        <div className="mock-switch" role="group" aria-label="Mock format">
          {["IELTS", "SAT"].map((name) => (
            <button
              key={name}
              aria-pressed={exam === name}
              onClick={() => select(name)}
            >
              {exam === name && <Selection id="mock-format" />}
              {name}
            </button>
          ))}
        </div>
        <ol key={exam} className="mock-order" aria-live="polite">
          {(exam === "IELTS"
            ? ["Listening", "Reading", "Writing"]
            : ["EBRW M1", "EBRW M2", "Math M1", "Math M2"]
          ).map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Landing({
  ready,
  tutors,
  go,
  cards,
}: {
  ready: boolean;
  tutors: Tutor[];
  go: Go;
  cards: (list: Tutor[], filter: string) => ReactNode;
}) {
  const [subject, pick] = useState("");
  // Reveal each block once. Content stays visible without JS or on a deep jump.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          if (
            !reduced.matches &&
            entry.boundingClientRect.top > window.innerHeight / 2
          ) {
            entry.target.setAttribute("data-arrived", "");
          }
        }
      },
      { rootMargin: "0px 0px 12px" },
    );
    document
      .querySelectorAll(
        "main.home :is([data-reveal], .discover article, .picks)",
      )
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [tutors.length]);
  const subjects = Array.from(new Set(tutors.map((t) => t.subject)));
  const active = subjects.includes(subject) ? subject : "";
  const list = tutors.filter((t) => !active || active === t.subject);
  return (
    <>
      <section className="discover">
        <div className="section-heading" data-reveal="">
          <h2>
            <Headline>Featured tutors</Headline>
          </h2>
          {tutors.length > 0 && (
            <button onClick={() => go("tutors")}>
              View all tutors <ArrowRight size={17} />
            </button>
          )}
        </div>
        {subjects.length > 0 && (
          <Subjects subjects={subjects} active={active} pick={pick} />
        )}
        <div className="matches">
          {list.length ? (
            cards(list.slice(0, 4), active)
          ) : ready ? (
            <EmptyState kind="roster" action={() => go("teach")} />
          ) : (
            <p role="status">Loading tutors…</p>
          )}
        </div>
      </section>
      <LessonGuide go={go} />
      <ExamGuide go={go} />
      <section className="handbook">
        <div data-reveal="">
          <span className="eyebrow">
            <BookOpen size={18} /> Student guide
          </span>
          <h2>
            <Headline>Frequently asked questions</Headline>
          </h2>
        </div>
        <div>
          {questions.map(([title, body]) => (
            <details key={title} name="questions" data-reveal="">
              <summary>
                {title}
                <Plus size={21} />
              </summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="teach-banner" data-reveal="">
        <div>
          <h2>
            <Headline>Teach what you know.</Headline>
          </h2>
          <p>
            Set your hourly rate and submit your certificate for Platform Admin
            review.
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
