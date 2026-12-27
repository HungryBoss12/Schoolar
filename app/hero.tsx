"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowDown,
  Check,
  Clock3,
  FileText,
  GraduationCap,
  MessageCircle,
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
  answers: [1, 2, 3, 4, 5, 6],
};
const ieltsParts = ["Listening", "Reading", "Writing"];
const satParts = ["EBRW M1", "EBRW M2", "Math M1", "Math M2"];
const scenes = [
  { id: "lesson", label: "Tutoring" },
  { id: "ielts", label: "IELTS" },
  { id: "sat", label: "SAT" },
] as const;
type Scene = (typeof scenes)[number]["id"];
const beats = [3600, 3000, 4200, 4200];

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

function ExamRoom({
  kind,
  started,
  part,
  select,
}: {
  kind: "ielts" | "sat";
  started: boolean;
  part: number;
  select: (part: number) => void;
}) {
  const parts = kind === "ielts" ? ieltsParts : satParts;
  const writing = kind === "ielts" && part === 2;
  return (
    <>
      <div className="room-clock">
        <span className="clock-dial">
          <Clock3 size={29} />
        </span>
        <div>
          <strong>{started ? "Module in progress" : "Waiting to start"}</strong>
          <small>The server timer runs for this section</small>
        </div>
      </div>
      <div
        className={"section-tabs" + (kind === "ielts" ? " three" : "")}
        role="group"
        aria-label={
          kind === "ielts" ? "Sample IELTS sections" : "Sample SAT modules"
        }
      >
        {parts.map((label, i) => (
          <button
            key={label}
            aria-pressed={part === i}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sample-answers" key={kind + part}>
        <div className="preview-title">
          {kind === "ielts" && part === 0 ? (
            <Headphones size={17} />
          ) : kind === "sat" && part >= 2 ? (
            <Calculator size={17} />
          ) : (
            <FileText size={17} />
          )}
          {parts[part]}
          {!writing && " answers"}
          {started && (
            <span className="save-state">
              <Check size={15} />
              Saved
            </span>
          )}
        </div>
        {writing ? (
          <p>
            Write your responses to both tasks. Your drafts save as you type.
          </p>
        ) : kind === "ielts" ? (
          <div
            className="answer-cells"
            role="group"
            aria-label="40 numbered answer spaces"
          >
            {Array.from({ length: 40 }, (_, i) => (
              <span
                key={i}
                className={
                  started && SAMPLE.answers.includes(i + 1) ? "answered" : ""
                }
              >
                {i + 1}
              </span>
            ))}
          </div>
        ) : (
          <p>
            {parts[part]} is timed on the server. Objective answers score when
            you submit the module.
          </p>
        )}
      </div>
    </>
  );
}

function Preview() {
  const root = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState(0);
  const [manual, setManual] = useState(false);
  const [paused, pause] = useState(false);
  const [hover, hovering] = useState(false);
  const [focused, focus] = useState(false);
  const [pressed, press] = useState(false);
  const [choice, choose] = useState<number | null>(null);
  const [part, select] = useState(0);
  const [sceneId, setSceneId] = useState<Scene>("lesson");
  const { running, reduced, visible } = usePreviewClock(
    root,
    !paused && !manual && !hover && !focused && !pressed,
    manual ? 0 : beats[beat],
    () =>
      setBeat((i) => {
        const next = (i + 1) % beats.length;
        setSceneId(next < 2 ? "lesson" : next === 2 ? "ielts" : "sat");
        select(0);
        return next;
      }),
  );
  const slot = manual ? choice : !reduced && beat === 1 ? 1 : null;
  const started = beat >= 2 || reduced;
  const stopped = paused || manual;
  function scene(next: Scene) {
    setManual(true);
    setSceneId(next);
    setBeat(next === "lesson" ? 0 : next === "ielts" ? 2 : 3);
    select(0);
    choose(null);
  }
  function toggle() {
    if (stopped) {
      if (manual) {
        setBeat(sceneId === "lesson" ? 0 : sceneId === "ielts" ? 2 : 3);
        select(0);
        choose(null);
      }
      setManual(false);
      pause(false);
      hovering(false);
      focus(false);
    } else pause(true);
  }
  const status =
    sceneId === "lesson"
      ? slot === null
        ? "Tutoring. Choose a sample time to preview a lesson."
        : "Sample 60-minute lesson at " +
          SAMPLE.slots[slot] +
          ". No booking made."
      : sceneId === "ielts"
        ? "IELTS mock. " +
          ieltsParts[part] +
          ". The server timer runs for this section."
        : "Digital SAT mock. " +
          satParts[part] +
          ". The server timer runs for this module.";
  return (
    <div
      ref={root}
      role="region"
      aria-label="Sample preview"
      className="try-stage"
      data-scene={sceneId}
      data-paused={!visible || (!manual && !running)}
      data-idle={!running}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") hovering(true);
      }}
      onPointerLeave={() => {
        hovering(false);
        press(false);
      }}
      onPointerDown={() => press(true)}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onFocus={() => focus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
      }}
    >
      <div className="stage-tools">
        <span className="sample-label">
          <span>Sample </span>preview
        </span>
        <div className="scene-options" role="group" aria-label="Preview mode">
          {scenes.map((item) => {
            const label = (
              <>
                {item.id === "lesson" ? (
                  <GraduationCap size={18} />
                ) : item.id === "ielts" ? (
                  <Headphones size={16} />
                ) : (
                  <Calculator size={16} />
                )}
                {item.label}
              </>
            );
            return (
              <button
                key={item.id}
                aria-pressed={sceneId === item.id}
                onClick={() => scene(item.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <button
          className="cycle"
          aria-label={
            reduced
              ? "Reset sample preview"
              : stopped
                ? "Play preview"
                : "Pause preview"
          }
          onClick={() => (reduced ? scene(sceneId) : toggle())}
        >
          {reduced ? (
            <RotateCcw size={16} />
          ) : stopped ? (
            <Play size={15} fill="currentColor" />
          ) : (
            <Pause size={15} fill="currentColor" />
          )}
        </button>
      </div>
      <div className="paper-stage">
        {sceneId === "lesson" ? (
          <div key="lesson" className="lesson-sample">
            <div className="preview-title">
              <span className="lesson-icon">
                <GraduationCap size={24} />
              </span>
              <div>
                Choose a lesson time
                <small>Preview a one-hour booking</small>
              </div>
              <span className="lesson-length">
                <Clock3 size={14} />
                60 min
              </span>
            </div>
            <div
              className="sample-slots"
              role="group"
              aria-label="Preview a 60-minute lesson"
            >
              {SAMPLE.slots.map((time, i) => (
                <button
                  key={time}
                  aria-pressed={slot === i}
                  onClick={() => {
                    setManual(true);
                    choose(slot === i ? null : i);
                  }}
                >
                  <Check size={14} aria-hidden="true" />
                  {time}
                </button>
              ))}
            </div>
            {slot === null ? (
              <div className="sample-rate">
                <ShieldCheck size={16} />
                Hourly rate shown upfront
              </div>
            ) : (
              <div key={slot} className="lesson-ticket">
                <strong>
                  <Check size={16} />
                  60-minute lesson · {SAMPLE.slots[slot]}
                </strong>
                <span>
                  <MessageCircle size={14} />
                  1:1 chat after booking
                </span>
              </div>
            )}
          </div>
        ) : (
          <div key={sceneId} className="exam-sample" data-started={started}>
            <ExamRoom
              kind={sceneId}
              started={started}
              part={part}
              select={(i) => {
                setManual(true);
                select(i);
              }}
            />
          </div>
        )}
      </div>
      <span
        className="preview-status"
        aria-live={manual ? "polite" : "off"}
        aria-atomic="true"
      >
        {status}
      </span>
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
        <picture className="campus-night" aria-hidden="true">
          <img
            src="/river-campus.webp"
            alt=""
            width="1983"
            height="793"
            fetchPriority="high"
          />
        </picture>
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
