import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  GraduationCap,
  Headphones,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Selection } from "./metal";
import { usePreviewClock } from "./hero-motion";

const slots = ["10:00", "14:00", "15:00", "16:30", "18:00"];
const week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

function Lesson({
  choice,
  pick,
  day,
  changeDay,
}: {
  choice: number | null;
  pick: (i: number) => void;
  day: Date;
  changeDay: (date: Date) => void;
}) {
  const year = day.getFullYear(),
    month = day.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const length = new Date(year, month + 1, 0).getDate();
  const [use24Hour, set24Hour] = useState(false);
  const [monthName, yearName] = monthLabel.format(day).split(" ");
  return (
    <>
      <div className="sample-info">
        <GraduationCap size={25} />
        <span>One-on-one tutoring</span>
        <strong>English conversation</strong>
        <p>Choose a date and time to see how lesson booking works.</p>
        <span data-target="start">
          <Clock3 size={15} />
          60 min
        </span>
        <span>
          <ShieldCheck size={15} />
          Hourly rate shown upfront
        </span>
      </div>
      <div className="sample-calendar">
        <div className="sample-row">
          <span>
            <b>{monthName}</b> {yearName}
          </span>
          <button
            aria-label="Previous month"
            onClick={() => changeDay(new Date(year, month - 1, 1))}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            aria-label="Next month"
            onClick={() => changeDay(new Date(year, month + 1, 1))}
          >
            <ChevronRight size={15} />
          </button>
        </div>
        <div
          className="sample-days"
          role="group"
          aria-label="Sample lesson dates"
        >
          {week.map((name) => (
            <span key={name}>{name}</span>
          ))}
          {Array.from({ length }, (_, i) => (
            <button
              key={i}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-label={`${monthName} ${i + 1}, ${yearName}`}
              aria-pressed={day.getDate() === i + 1}
              onClick={() => changeDay(new Date(year, month, i + 1))}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <div className="sample-times">
        <div className="sample-row">
          <span>
            <b>{week[day.getDay()]}</b> {day.getDate()}
          </span>
          {[false, true].map((value) => (
            <button
              key={String(value)}
              aria-pressed={use24Hour === value}
              onClick={() => set24Hour(value)}
            >
              {value ? "24h" : "12h"}
            </button>
          ))}
        </div>
        <div
          className="sample-slots"
          role="group"
          aria-label="Choose a lesson time"
        >
          {slots.map((slot, i) => {
            const [h, m] = slot.split(":");
            return (
              <button
                key={slot}
                data-target={i === 1 ? "answer" : undefined}
                aria-pressed={choice === i}
                onClick={() => pick(i)}
              >
                {choice === i && <Check size={14} />}
                {use24Hour
                  ? slot
                  : `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? "AM" : "PM"}`}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
const ieltsParts = ["Listening", "Reading", "Writing"];
const satParts = ["EBRW M1", "EBRW M2", "Math M1", "Math M2"];
const scenes = [
  { id: "lesson", label: "Tutoring" },
  { id: "ielts", label: "IELTS" },
  { id: "sat", label: "SAT" },
] as const;
type Scene = (typeof scenes)[number]["id"];
const beats = [660, 760, 820, 740, 1850, 720];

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

export default function Preview() {
  // Use the visitor's calendar only after hydration of the static export.
  const [day, setDay] = useState<Date>();
  useEffect(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setDay(tomorrow);
  }, []);
  const root = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>("lesson");
  const [beat, setBeat] = useState(0);
  const [paused, pause] = useState(false);
  const [manual, setManual] = useState(false);
  const [part, select] = useState(0);
  const [choice, choose] = useState<number | null>(null);
  function pick(i: number) {
    setManual(true);
    choose(i);
  }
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
  const [prompt, ...options] = lesson ? [""] : questions[scene][part];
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
    const node = stage.querySelector<HTMLElement>(`[data-target="${target}"]`);
    if (!node || manual || reduced) return;
    const place = () => {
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
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    observer.observe(node);
    return () => observer.disconnect();
  }, [target, scene, day, manual, reduced, part]);
  const idle = manual || paused;
  const Control = reduced ? RotateCcw : idle ? Play : Pause;
  return (
    <div
      ref={root}
      role="region"
      aria-label="Sample preview"
      className="sample-stage"
      onFocus={(event) => {
        if (event.target.matches(":focus-visible:not(.sample-toggle)"))
          setManual(true);
      }}
      data-scene={scene}
      data-running={running}
    >
      <div className="sample-bar">
        <GraduationCap size={16} /> Sample preview
      </div>
      <div className="try-stage" data-running={running}>
        <div className="sample-tools">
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
                  {scene === id && <Selection id="preview-mode" />}
                  <Icon size={17} />
                  {label}
                </button>
              );
            })}
          </div>
          <button
            className="sample-toggle"
            aria-label={
              reduced
                ? "Reset sample preview"
                : idle
                  ? "Play preview"
                  : "Pause preview"
            }
            onClick={() => {
              if (reduced || manual)
                switchTo(reduced ? "lesson" : scene, false);
              pause(!reduced && !idle);
            }}
          >
            <Control size={16} fill={reduced ? "none" : "currentColor"} />
          </button>
        </div>
        <div className="demo-sheet" key={scene}>
          {lesson ? (
            day && (
              <Lesson
                day={day}
                choice={choice}
                pick={pick}
                changeDay={(date) => {
                  setDay(date);
                  setManual(true);
                  choose(null);
                }}
              />
            )
          ) : (
            <div className="sample-exam">
              <span data-target="start">Question 1</span>
              <div
                className="demo-parts"
                role="group"
                aria-label={
                  scene === "sat"
                    ? "Sample SAT modules"
                    : "Sample IELTS sections"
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
                    {part === i && <Selection id="preview-part" />}
                    {name}
                  </button>
                ))}
              </div>
              <div key={part} className="demo-task">
                <strong>{prompt}</strong>
                <div className="demo-options">
                  {options.map((name, i) => (
                    <button
                      key={name}
                      data-target={i === 1 ? "answer" : undefined}
                      aria-pressed={choice === i}
                      onClick={() => pick(i)}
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
                    Answer selected · {options[choice]}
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
          )}
        </div>
      </div>
      {!idle && !reduced && (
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
