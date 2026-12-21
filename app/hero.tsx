"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowDown,
  Award,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  GraduationCap,
  MessageCircle,
  MousePointer2,
  Pause,
  Play,
  ShieldCheck,
  Armchair,
  Headphones,
  RotateCcw,
} from "lucide-react";
import { useDepth, useHeroSurface, usePreviewClock } from "./hero-motion";
import "./hero.css";

const SAMPLE = {
  slots: ["10:00 AM", "2:00 PM", "4:30 PM"],
  credential: "IELTS Band 8.5",
  answers: [1, 2, 3, 4, 5, 6],
};
const parts = ["Listening", "Reading", "Writing", "Speaking"];
// 8.2 seconds per scene. Keep each duration distinct so a new beat resets the clock.
const beats = [3600, 3000, 1600, 1300, 6900];

function Marks() {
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
        stroke="#ffda80"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <path d="M48 3Q46 35 21 40Q44 41 48 77Q51 42 74 39Q49 35 48 3Z M15 58Q13 75 3 79Q14 80 15 95Q16 81 27 78Q17 76 15 58Z" />
      </svg>
      <svg
        className="pencil-rays"
        viewBox="0 0 66 60"
        fill="none"
        stroke="#ffda80"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <path d="M5 27 17 5M18 37 53 16M29 51l30-1" />
      </svg>
    </div>
  );
}

function Room({
  started,
  part,
  select,
}: {
  started: boolean;
  part: number;
  select: (part: number) => void;
}) {
  return (
    <>
      <div className="room-clock">
        <span className="clock-dial">
          <Clock3 size={29} />
        </span>
        <div>
          <strong>
            {started ? "Section in progress" : "Waiting to start"}
          </strong>
          <small>Invigilator controls the timer</small>
        </div>
      </div>
      <div
        className="section-tabs"
        role="group"
        aria-label="Sample exam sections"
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
      <div className="sample-answers" key={part}>
        <div className="preview-title">
          {part === 0 ? <Headphones size={17} /> : <FileText size={17} />}
          {parts[part]}
          {part < 2 && " answers"}
          {started && part !== 3 && (
            <span className="save-state">
              <Check size={15} />
              Saved
            </span>
          )}
        </div>
        {part < 2 ? (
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
            {part === 2
              ? "Write your responses to both tasks. Your drafts save as you type."
              : "Meet your examiner in person for the interview, individual talk and discussion."}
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
  const { running, reduced, visible } = usePreviewClock(
    root,
    !paused && !manual && !hover && !focused && !pressed,
    manual ? 0 : beats[beat],
    () => setBeat((i) => (i + 1) % beats.length),
  );
  const mock = beat >= 3;
  const slot = manual ? choice : !reduced && beat === 1 ? 1 : null;
  const started = beat === 4 || reduced;
  const stopped = paused || manual;
  function scene(exam: boolean) {
    setManual(true);
    setBeat(exam ? 4 : 0);
    select(0);
    choose(null);
  }
  function toggle() {
    if (stopped) {
      if (manual) {
        setBeat(mock ? 3 : 0);
        select(0);
        choose(null);
      }
      setManual(false);
      pause(false);
      hovering(false);
      focus(false);
    } else pause(true);
  }
  const status = mock
    ? "IELTS mock. Seat assigned by your school. " +
      parts[part] +
      ". Invigilator controls the timer."
    : slot === null
      ? "Tutoring. Choose a sample time to preview a lesson."
      : "Sample 60-minute lesson at " +
        SAMPLE.slots[slot] +
        ". No booking made.";
  return (
    <div
      ref={root}
      role="region"
      aria-label="Sample preview"
      className="try-stage"
      data-manual={manual}
      data-scene={mock ? "exam" : "lesson"}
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
      <div className="stage-depth">
        <div className="stage-light" />
        <div className="mint-disc" />
        <Marks />
        <div className="portrait">
          <img
            src="/student.webp"
            alt=""
            width="1080"
            height="1080"
            fetchPriority="high"
          />
        </div>
        <div className="cert-anchor">
          <div className="paper-badge">
            <span>{mock ? <Armchair /> : <Award />}</span>
            <div key={String(mock)}>
              {mock ? "Room & seat" : SAMPLE.credential}
              <small>
                {mock ? "Seat assigned by your school" : "Certified tutor"}
              </small>
            </div>
          </div>
        </div>
        {!mock && (
          <div className="verified">
            <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden>
              <circle cx="10" cy="10" r="10" fill="#006753" />
              <path
                d="M5 10l3.5 3.5L15 7"
                fill="none"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Reviewed certificate
          </div>
        )}
        <div className="paper-stage">
          <div className="sheet" />
          {mock ? (
            <div key="exam" className="exam-sample" data-started={started}>
              <Room
                started={started}
                part={part}
                select={(i) => {
                  setManual(true);
                  setBeat(4);
                  select(i);
                }}
              />
            </div>
          ) : (
            <div key="lesson" className="lesson-sample">
              <div className="preview-title">
                <CalendarDays size={18} />
                Flexible time slots{" "}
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
                    {slot === i && <Check size={15} />}
                    {time}
                  </button>
                ))}
                {beat === 0 && !manual && !reduced && (
                  <MousePointer2
                    className="demo-cursor"
                    aria-hidden
                    size={25}
                    fill="#062f2a"
                    stroke="white"
                  />
                )}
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
                    Book 60-minute lesson
                  </strong>
                  <span>
                    Certified tutor · {SAMPLE.slots[slot]} · Rate shown upfront
                  </span>
                  <span>
                    <MessageCircle size={14} />
                    Direct tutor contact
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="stage-tools">
        <span className="sample-label">Sample preview</span>
        <div className="scene-options" role="group" aria-label="Preview mode">
          {["Tutoring", "IELTS mock"].map((name, i) => {
            const exam = i === 1;
            const label = (
              <>
                {exam ? <FileText size={16} /> : <GraduationCap size={18} />}
                {name}
              </>
            );
            return (
              <button
                key={name}
                aria-pressed={mock === exam}
                onClick={() => scene(exam)}
              >
                {label}
                <span aria-hidden="true">{label}</span>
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
          onClick={() => (reduced ? scene(mock) : toggle())}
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
      <span className="preview-status" aria-live="polite" aria-atomic="true">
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
  useDepth(root);
  return (
    <div ref={root} className="booking-hero">
      <div className="notebook" aria-hidden />
      <div className="frame hero-layout">
        <div className="promise">
          <h1>
            <span className="word-mask">
              <span>Learn</span> <span>from</span> <span>peers.</span>
            </span>{" "}
            <em className="word-mask">
              <span>Grow</span>{" "}
              <span>
                together.
                <svg aria-hidden viewBox="0 0 310 25">
                  <path d="M2 19 Q124 -8 300 9 Q314 11 304 15 Q158 5 6 24 Z" />
                </svg>
              </span>
            </em>
          </h1>
          <p>
            Book hourly lessons with certified student tutors or take an IELTS
            mock test at your school.
          </p>
          <div className="promise-actions">
            <button className="btn mint" onClick={() => go("tutors")}>
              Find a tutor <ArrowRight size={20} />
            </button>
            <button className="btn outline" onClick={() => go("mocks")}>
              <FileText size={19} /> IELTS mock tests
            </button>
          </div>
          <div className="assurance">
            <ShieldCheck size={18} />
            One-to-one lessons <b aria-hidden /> Direct tutor contact
          </div>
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
      <div className="tear" />
    </div>
  );
}
