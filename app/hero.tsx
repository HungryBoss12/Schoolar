"use client";

import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  Check,
  CircleHelp,
  FileText,
  GraduationCap,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useHeroSurface } from "./hero-motion";
import { useQuiet } from "./motion-ui";
import Preview from "./hero-preview";

function StudyClock() {
  const [time, setTime] = useState<Date>();
  useEffect(() => {
    const tick = () => setTime(new Date());
    tick();
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);
  const minutes = time ? time.getUTCHours() * 60 + time.getUTCMinutes() : 0;
  return (
    <span aria-hidden className="study-clock" data-zone="UTC">
      <span className="clock-face">
        <span style={{ transform: `rotate(${minutes * 0.5}deg)` }} />
        <span style={{ transform: `rotate(${minutes * 6}deg)` }} />
      </span>
    </span>
  );
}

const shortcuts = [
  [Users, "Featured tutors", ".discover"],
  [BookOpen, "Your first lesson", ".lesson-guide"],
  [FileText, "Mock test guide", ".exam-guide"],
  [CircleHelp, "Frequently asked questions", ".handbook"],
] as const;

export default function Hero({
  go,
}: {
  go: (page: "tutors" | "mocks" | "teach") => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useHeroSurface(root);
  const quiet = useQuiet();
  function jump(selector: string) {
    const target = document.querySelector<HTMLElement>("main.home " + selector);
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: quiet ? "instant" : "smooth" });
  }

  return (
    <div ref={root} className="booking-hero">
      <section className="promise" aria-labelledby="schoolar-title">
        <div className="lesson-badge">
          <span>1:1</span> Hourly lessons with verified tutors
        </div>
        <h1
          id="schoolar-title"
          aria-label="Find peer tutors. IELTS and SAT mocks."
        >
          <span className="title-row">
            Find{" "}
            <span className="study-photo" aria-hidden>
              <img
                src="/study-0.webp"
                alt=""
                width="120"
                height="69"
                fetchPriority="high"
              />
              <img src="/peer-lesson.webp" alt="" width="120" height="69" />
            </span>{" "}
            peer tutors.
          </span>{" "}
          <span className="lesson-tile" aria-hidden>
            <span>
              Lesson <small>1 hr</small>
            </span>
            <span>
              <Check size={14} />
              2:00 PM
            </span>
          </span>{" "}
          <span className="title-row">
            IELTS <StudyClock />{" "}
            <span className="title-end">
              and SAT <em className="sweep">mocks.</em>
            </span>
          </span>
        </h1>
        <p>Book a lesson or take a timed mock at your school.</p>
        <div className="promise-actions">
          <button className="mint" onClick={() => go("tutors")}>
            <GraduationCap size={21} /> Find a tutor
          </button>
          <button className="outline" onClick={() => location.assign("/login")}>
            <FileText size={20} /> Enter a mock code
          </button>
          <div className="hero-teach">
            <button className="teach-link" onClick={() => go("teach")}>
              Become a tutor <ArrowUpRight size={15} />
            </button>
            <span>Set your own hourly rate and availability.</span>
          </div>
          <div
            className="hero-shortcuts"
            role="group"
            aria-label="Explore Schoolar"
          >
            {shortcuts.map(([Icon, label, selector]) => (
              <button
                key={label}
                aria-label={label}
                onClick={() => jump(selector)}
              >
                <Icon size={19} strokeWidth={1.8} />
              </button>
            ))}
          </div>
        </div>
      </section>
      <Preview />
      <button
        className="scroll-paper"
        aria-label="Scroll to featured tutors"
        onClick={() => jump(".discover")}
      >
        <ArrowDown size={19} />
      </button>
    </div>
  );
}
