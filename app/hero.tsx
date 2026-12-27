"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowDown,
  Check,
  Clock3,
  FileText,
  GraduationCap,
  MousePointer2,
  Pause,
  Play,
  ShieldCheck,
  Headphones,
  RotateCcw,
  Calculator,
} from "lucide-react";
import { useHeroSurface, usePreviewClock } from "./hero-motion";

const SAMPLE = {
  slots: ["10:00 AM", "2:00 PM", "4:30 PM"],
};
const ieltsParts = ["Listening", "Reading", "Writing"];
const satParts = ["EBRW M1", "EBRW M2", "Math M1", "Math M2"];
const scenes = [
  { id: "lesson", label: "Tutoring" },
  { id: "ielts", label: "IELTS" },
  { id: "sat", label: "SAT" },
] as const;
type Scene = (typeof scenes)[number]["id"];
const beats = [660, 760, 820, 740, 1850, 720];

export function Marks() {
  return (
    <div className="study-marks" aria-hidden="true">
      <svg
        className="flight"
        viewBox="0 0 180 163"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          className="trail"
          strokeDasharray="5 7"
          d="M4 159C25 112 102 148 90 109C77 74 22 130 86 126Q131 121 128 72"
        />
        <path
          className="plane-tip"
          strokeWidth="3"
          d="m100 36 75-29-24 65-17-19-14 14 2-22Z M122 45 174 8l-40 45m-14 14 10-18"
        />
      </svg>
      <svg
        className="pencil-stars"
        viewBox="0 0 80 100"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <path d="M48 3Q46 35 21 40Q44 41 48 77Q51 42 74 39Q49 35 48 3Z M15 58Q13 75 3 79Q14 80 15 95Q16 81 27 78Q17 76 15 58Z" />
      </svg>
      <svg
        className="pencil-rays"
        viewBox="0 0 66 60"
        fill="none"
        stroke="var(--lime)"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <path d="M5 27 17 5M18 37 53 16M29 51l30-1" />
      </svg>
    </div>
  );
}

const questions = {
  ielts: [
    ["Where will the study group meet?", "Café", "Library", "Hall"],
    ["Which word means “brief”?", "Concise", "Distant", "Quiet"],
    ["Choose a formal opening.", "Hi!", "Dear Sir", "Hey!"],
  ],
  sat: [
    ["The team ___ ready to begin.", "are", "is", "be"],
    ["Which word means “precise”?", "Broad", "Brief", "Exact"],
    ["If 3x + 4 = 19, what is x?", "3", "5", "7"],
    ["What is the slope of y = 2x − 1?", "2", "1", "−1"],
  ],
};

function Preview() {
  const root = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>("lesson");
  const [beat, setBeat] = useState(0);
  const [paused, pause] = useState(false);
  const [manual, setManual] = useState(false);
  const [part, select] = useState(0);
  const [choice, choose] = useState<number | null>(null);
  const next =
    scenes[(scenes.findIndex((item) => item.id === scene) + 1) % scenes.length]
      .id;
  function switchTo(id: Scene, interactive: boolean) {
    setScene(id);
    select(0);
    choose(null);
    setManual(interactive);
    setBeat(0);
  }
  const lesson = scene === "lesson";
  const { running, reduced } = usePreviewClock(
    root,
    !paused && !manual,
    beats[beat],
    () => {
      if (beat === beats.length - 1) return switchTo(next, false);
      if (beat === 1 && scene === "sat") select(2);
      if (beat === 3) choose(1);
      setBeat(beat + 1);
    },
  );
  const parts = scene === "sat" ? satParts : ieltsParts;
  const [prompt, ...options] = lesson
    ? ["Choose a lesson time", ...SAMPLE.slots]
    : questions[scene][part];
  const target =
    beat === 0
      ? "start"
      : beat >= 5
        ? next
        : scene === "sat" && beat < 3
          ? "module"
          : "answer";
  useLayoutEffect(() => {
    const stage = root.current!;
    const node = stage.querySelector<HTMLElement>(`[data-target="${target}"]`)!;
    function place() {
      const box = node.getBoundingClientRect(),
        frame = stage.getBoundingClientRect();
      stage.style.setProperty(
        "--cx",
        box.left - frame.left + box.width * 0.71 + "px",
      );
      stage.style.setProperty(
        "--cy",
        box.top - frame.top + box.height * 0.69 + "px",
      );
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    observer.observe(node);
    return () => observer.disconnect();
  }, [target, scene]);
  const idle = manual || paused;
  const Control = reduced ? RotateCcw : idle ? Play : Pause;
  return (
    <div
      ref={root}
      role="region"
      aria-label="Sample preview"
      className="try-stage"
      data-scene={scene}
      data-running={running}
    >
      <div className="demo-tools">
        <div
          role="group"
          aria-label="Sample preview modes"
          className="demo-modes"
        >
          {scenes.map(({ id, label }, i) => {
            const Icon = [GraduationCap, Headphones, Calculator][i];
            return (
              <button
                key={id}
                data-target={id}
                aria-pressed={scene === id}
                onClick={() => switchTo(id, true)}
              >
                <Icon size={17} />
                {label}
              </button>
            );
          })}
        </div>
        <button
          className="demo-toggle"
          aria-label={
            reduced
              ? "Reset sample preview"
              : idle
                ? "Play preview"
                : "Pause preview"
          }
          onClick={() => {
            if (reduced || manual) switchTo(reduced ? "lesson" : scene, false);
            pause(!reduced && !idle);
          }}
        >
          <Control size={16} fill={reduced ? "none" : "currentColor"} />
        </button>
      </div>
      <div className="demo-sheet" key={scene}>
        <div className="demo-meta">
          <span>Sample preview</span>
          <span data-target="start">
            {lesson ? (
              <>
                <Clock3 size={15} />
                60 min
              </>
            ) : (
              <>Question 1</>
            )}
          </span>
        </div>
        {lesson ? (
          <div className="demo-topic">
            <span>
              <GraduationCap size={22} />
            </span>
            <div>
              One-on-one tutoring<small>English conversation</small>
            </div>
          </div>
        ) : (
          <div
            className="demo-parts"
            role="group"
            aria-label={
              scene === "sat" ? "Sample SAT modules" : "Sample IELTS sections"
            }
          >
            {parts.map((name, i) => (
              <button
                key={name}
                data-target={i === 2 ? "module" : undefined}
                aria-pressed={part === i}
                onClick={() => {
                  setManual(true);
                  select(i);
                  choose(null);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <div key={part} className="demo-task">
          <strong>{prompt}</strong>
          <div className="demo-options">
            {options.map((name, i) => (
              <button
                key={name}
                data-target={i === 1 ? "answer" : undefined}
                aria-pressed={choice === i}
                onClick={() => {
                  setManual(true);
                  choose(i);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="demo-result" key={String(choice)}>
          {choice !== null ? (
            <>
              <Check size={16} />
              {lesson
                ? options[choice] + " selected"
                : "Answer selected · " + options[choice]}
            </>
          ) : lesson ? (
            <>
              <ShieldCheck size={16} />
              Hourly rate shown upfront
            </>
          ) : scene === "ielts" && part === 0 ? (
            <>
              <Headphones size={15} />
              “Let’s meet at the library.”
            </>
          ) : (
            "Select one answer"
          )}
        </div>
      </div>
      {!manual && !reduced && (
        <span
          aria-hidden="true"
          className="demo-pointer"
          data-click={beat === 4 || (scene === "sat" && beat === 2)}
        >
          <MousePointer2 size={27} />
        </span>
      )}
    </div>
  );
}

export default function Hero({
  go,
}: {
  go: (page: "tutors" | "mocks" | "teach") => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useHeroSurface(root);
  return (
    <div ref={root} className="booking-hero">
      <div className="frame hero-layout">
        <div className="promise">
          <h1>
            <svg className="starlight" viewBox="0 0 100 30" aria-hidden="true">
              <path d="M4 11Q4 15 7 15Q4 15 4 19Q4 15 1 15Q4 15 4 11" />
              <path d="M9 9Q9 11 10.5 11Q9 11 9 13Q9 11 7.5 11Q9 11 9 9" />
              <path d="M94 4Q94 7 96.4 7Q94 7 94 10Q94 7 91.6 7Q94 7 94 4" />
            </svg>
            <span className="word-mask">
              <span>Peer</span> <span>tutors.</span>
            </span>{" "}
            <em className="word-mask">
              <span>IELTS</span>{" "}
              <span>
                and SAT mocks.
                <svg aria-hidden viewBox="0 0 310 25">
                  <path d="M2 19 Q124 -8 300 9 Q314 11 304 15 Q158 5 6 24 Z" />
                </svg>
              </span>
            </em>
          </h1>
          <p>
            Book one-on-one lessons with verified peer tutors or take a timed
            mock test at your school.
          </p>
          <div className="promise-actions">
            <button className="btn mint" onClick={() => go("tutors")}>
              Find a tutor <ArrowRight size={20} />
            </button>

            <button
              className="btn outline"
              onClick={() => location.assign("/login")}
            >
              <FileText size={19} /> Enter a mock code
            </button>
            <button className="teach-link" onClick={() => go("teach")}>
              Become a tutor <ArrowRight size={15} />
            </button>
          </div>
        </div>
        <div className="campus-anchor">
          <picture className="campus-night" aria-hidden="true">
            <img
              src="/river-campus.webp"
              alt=""
              width="1983"
              height="793"
              fetchPriority="high"
            />
          </picture>
        </div>
        <Preview />
      </div>
      <button
        className="scroll-paper"
        aria-label="Scroll to featured tutors"
        onClick={() => {
          const main = document.querySelector<HTMLElement>("main.home");
          main?.focus({ preventScroll: true });
          main?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
        }}
      >
        <ArrowDown size={19} />
      </button>
    </div>
  );
}
