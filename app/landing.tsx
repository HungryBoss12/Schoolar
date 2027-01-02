import { animate, inView, motion } from "motion/react";
import { easeOutQuint } from "./motion";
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
import { Headline, Fill, useQuiet } from "./motion-ui";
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

export function SectionAction({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  const quiet = useQuiet();
  return (
    <motion.button
      className="section-action"
      onClick={onClick}
      whileTap={quiet ? undefined : { scale: 0.975 }}
      transition={{ duration: 0.165, ease: easeOutQuint }}
    >
      {children}
    </motion.button>
  );
}

const reveal = { duration: 0.24, ease: easeOutQuint };
const DisclosureIcon = motion.create(Plus);

function Question({ title, answer }: { title: string; answer: string }) {
  const quiet = useQuiet();
  const [open, setOpen] = useState(false);
  return (
    <details
      name="questions"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        {title}
        <span aria-hidden>
          <DisclosureIcon
            size={19}
            initial={false}
            animate={{ rotate: open ? 45 : 0 }}
            transition={quiet ? { duration: 0 } : reveal}
          />
        </span>
      </summary>
      <motion.p
        initial={false}
        animate={
          open && !quiet ? { opacity: [0, 1], y: [4, 0] } : { opacity: 1, y: 0 }
        }
        transition={quiet ? { duration: 0 } : reveal}
      >
        {answer}
      </motion.p>
    </details>
  );
}

const lessonSteps = [
  [
    "Choose a verified tutor",
    "We review every tutor’s credentials. Compare subjects, certificates, and hourly rates on each profile.",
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
    <section
      className="lesson-guide"
      data-reveal=""
      aria-labelledby="lesson-heading"
    >
      <img
        src="/library-lesson.webp"
        width="1254"
        height="1254"
        loading="lazy"
        alt="Two students working through a problem in the school library"
      />
      <div>
        <div>
          <span className="eyebrow">
            <GraduationCap size={19} /> Peer tutoring
          </span>
          <h2 id="lesson-heading">Your first lesson</h2>
        </div>
        <ol>
          {lessonSteps.map(([title, body], i) => (
            <li key={title}>
              <span aria-hidden="true">{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <SectionAction onClick={() => go("tutors")}>
          Compare tutors <ArrowRight size={19} />
        </SectionAction>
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
    <section
      className="exam-guide"
      data-reveal=""
      aria-labelledby="exam-heading"
    >
      <div>
        <span className="eyebrow">
          <Headphones size={18} /> IELTS and SAT mocks
        </span>
        <h2 id="exam-heading">Ready for exam day?</h2>
        <p>
          Sign in as a tester and enter the code for a live sitting. IELTS
          covers Listening, Reading, and Writing. Digital SAT covers EBRW M1,
          EBRW M2, Math M1, and Math M2.
        </p>
        <SectionAction onClick={() => go("mocks")}>
          Open mock tests <ArrowUpRight size={19} />
        </SectionAction>
      </div>
      <div className="prep" role="group" aria-labelledby="prep-heading">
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
        <SectionAction onClick={() => location.assign("/login")}>
          Sign in to enter a code <ArrowRight size={19} />
        </SectionAction>
        <a className="code-link" href="/tester/enter">
          Already signed in? Enter a code
        </a>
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
  const quiet = useQuiet();
  useEffect(() => {
    if (quiet || !("IntersectionObserver" in window)) return;
    // Keep the initial render visible, including deep links and keyboard jumps.
    const animations = new Set<ReturnType<typeof animate>>();
    const stop = inView("main.home [data-reveal]", (element, entry) => {
      if (entry.boundingClientRect.top < window.innerHeight / 2) return;
      const animation = animate(
        element,
        { opacity: [0, 1], y: [4, 0] },
        reveal,
      );
      animations.add(animation);
    });
    return () => {
      stop();
      animations.forEach((animation) => animation.complete());
    };
  }, [quiet]);
  const subjects = Array.from(new Set(tutors.map((t) => t.subject)));
  const active = subjects.includes(subject) ? subject : "";
  const list = tutors.filter((t) => !active || active === t.subject);
  return (
    <>
      <section className="discover" data-reveal="">
        <div className="section-heading">
          <h2>Featured tutors</h2>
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
            <div className="roster-empty">
              <GraduationCap size={24} aria-hidden />
              <h3>No tutor profiles yet</h3>
              <p>Verified tutor profiles will appear here when available.</p>
              <SectionAction onClick={() => go("teach")}>
                Become a tutor <ArrowRight size={19} />
              </SectionAction>
            </div>
          ) : (
            <p role="status">Loading tutors…</p>
          )}
        </div>
      </section>
      <LessonGuide go={go} />
      <ExamGuide go={go} />
      <section className="handbook" data-reveal="">
        <div>
          <span className="eyebrow">
            <BookOpen size={18} /> Student guide
          </span>
          <h2>Frequently asked questions</h2>
        </div>
        <div>
          {questions.map(([title, body]) => (
            <Question key={title} title={title} answer={body} />
          ))}
        </div>
      </section>
      <section className="teach-banner" data-reveal="">
        <div>
          <h2>Teach what you know.</h2>
          <p>Set your hourly rate and submit your certificate for review.</p>
          <SectionAction onClick={() => go("teach")}>
            Apply to teach <ArrowUpRight size={19} />
          </SectionAction>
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
