"use client";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Bookmark,
  EllipsisVertical,
  Calculator,
  Highlighter,
  BookOpen,
  Check,
  X,
  ArrowLeft,
  CloudCheck,
} from "lucide-react";
import {
  type Question,
  type SectionAnswers,
  type SanitizedSection,
  sectionLabel,
} from "../testing";
import { Reference, Graph, PassageText } from "./sat-tools";
import "./sat.css";

export type Graded = Question & {
  correct_answer: string;
  is_correct: boolean;
  rationale?: string;
  domain?: string;
  difficulty?: string;
};
type Props = {
  section: SanitizedSection;
  answers: SectionAnswers;
  name?: string;
  timer?: string;
  notice?: string;
  save?: string;
  disabled?: boolean;
  onChange?: (v: SectionAnswers) => void;
  submit?: () => void;
  exit?: () => void;
  review?: { rows: Graded[]; start: number; close: () => void };
};
export default function SatRunner({
  section,
  answers,
  name,
  timer,
  notice,
  save,
  disabled,
  onChange,
  submit,
  exit,
  review,
}: Props) {
  const [back, setBack] = useState(false);
  const [index, setIndex] = useState(review?.start ?? 0);
  const [popup, open] = useState("");
  const [hidden, hide] = useState(false);
  const [summary, check] = useState(false);
  const [graph, calc] = useState(false);
  const [reference, sheet] = useState(false);
  const [annotate, pen] = useState(false);
  const [eliminate, mode] = useState(false);
  const [cuts, cut] = useState<Record<string, boolean>>({});
  const [split, resize] = useState(50);
  const splitTo = (n: number) => resize(Math.max(30, Math.min(70, n)));
  const main = useRef<HTMLDivElement>(null);
  const qs = section.payload.questions,
    q = qs[index],
    count = qs.length,
    key = section.section_key,
    math = key.startsWith("math"),
    moduleNo = key.slice(-1);
  const graded = review?.rows[index];
  const jump = (n: number) => {
    main.current?.scrollTo(0, 0);
    open("");
    check(false);
    if (review) setBack(n < index);
    setIndex(n);
    main.current?.focus();
  };
  function toggle(id: string) {
    open(popup === id ? "" : id);
  }
  useEffect(() => {
    if (!popup) return;
    function outside(e: Event) {
      if (e.target instanceof Element && !e.target.closest(".sat-anchor"))
        open("");
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        open("");
        document
          .querySelector<HTMLButtonElement>(
            ".sat-anchor button[aria-expanded=true]",
          )
          ?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [popup]);
  if (!q)
    return (
      <div role="alert">
        No questions available. <a href="/tester">Back to dashboard</a>
      </div>
    );
  const value = answers.responses[q.id] ?? "",
    flag = !!answers.flags[q.id];
  const answer = (v: string) =>
    onChange?.({ ...answers, responses: { ...answers.responses, [q.id]: v } });
  const done = qs.filter((item) => answers.responses[item.id]?.trim()).length;
  const last = index === count - 1;
  const goReview = () => {
    main.current?.scrollTo(0, 0);
    check(true);
    open("");
    main.current?.focus();
  };
  const grid = (
    <>
      <div className="sat-legend">
        {review ? (
          <>
            <span>✓ Correct</span>
            <span>✕ Incorrect</span>
          </>
        ) : (
          <>
            <span>
              <i />
              Unanswered
            </span>
            <span>
              <i className="filled" />
              Answered
            </span>
          </>
        )}
        <span>
          <Bookmark fill="currentColor" />
          For review
        </span>
        <strong>
          {done} / {count} answered
        </strong>
      </div>
      <div className="sat-grid">
        {qs.map((item, i) => {
          const marked = answers.flags[item.id],
            state = review
              ? review.rows[i].is_correct
                ? "correct"
                : "incorrect"
              : answers.responses[item.id]?.trim()
                ? "answered"
                : "unanswered";
          return (
            <button
              key={item.id}
              aria-label={`Question ${i + 1}, ${state}${marked ? ", for review" : ""}`}
              data-state={state}
              aria-current={i === index ? "step" : undefined}
              onClick={() => jump(i)}
            >
              {i + 1}
              {marked && <Bookmark fill="currentColor" />}
              {review && (state === "correct" ? <Check /> : <X />)}
            </button>
          );
        })}
      </div>
    </>
  );
  const passages = section.payload.passages;
  const linked = q.passage_id
    ? passages.filter((p) => p.id === q.passage_id)
    : passages;
  const parts =
    !math && !linked.length && !q.stimulus
      ? q.prompt.match(
          /^([\s\S]+?[.!?])\s+((?:Which|What|How|Why|According|Choose|Select)\b[\s\S]*)$/i,
        )
      : null;
  const stem = parts?.[2] ?? q.prompt;
  const texts = q.stimulus
    ? [{ id: q.id, text: q.stimulus, title: "" }]
    : linked.length
      ? linked
      : [{ id: q.id, text: parts?.[1] ?? q.prompt, title: "" }];
  const correct = graded?.correct_answer;
  const toolTitle = `Section ${math ? 2 : 1}, Module ${moduleNo}: ${math ? "Math" : "Reading and Writing"}`;
  return (
    <div
      role="main"
      className="sat-shell"
      data-review={!!review}
      data-back={review && back}
    >
      {review ? (
        <div className="sat-top">
          <button onClick={review.close}>
            <ArrowLeft />
            {math ? "Math" : "EBRW"} · Module {moduleNo}
          </button>
          <div className="sat-tools">
            <strong className={graded?.is_correct ? "good" : "bad"}>
              {graded?.is_correct ? "✓ Correct" : "✕ Incorrect"}
            </strong>
            {index + 1} / {count}
          </div>
        </div>
      ) : (
        <div className="sat-top">
          <div className="sat-anchor sat-heading">
            <h1>{toolTitle}</h1>
            <button
              aria-expanded={popup === "directions"}
              onClick={() => toggle("directions")}
            >
              Directions <ChevronDown />
            </button>
            {popup === "directions" && (
              <div className="sat-pop">
                <h2>{sectionLabel(key)}</h2>
                {math
                  ? "Choose one answer or enter a numerical response. You may use the calculator and reference sheet throughout this module."
                  : "Read each text and choose the best answer. Select Annotate, then drag over text to highlight it."}{" "}
                You can revisit questions until you submit this module or time
                runs out.
              </div>
            )}
          </div>
          <div className="sat-clock">
            <div>
              <strong role="timer">{hidden ? "" : timer}</strong>
              <button onClick={() => hide(!hidden)}>
                {hidden ? "Show" : "Hide"}
              </button>
            </div>
            <small role="status">
              {save === "Saved" && <CloudCheck />}
              {save}
            </small>
          </div>
          <div className="sat-tools">
            {math ? (
              <>
                <button aria-pressed={graph} onClick={() => calc(!graph)}>
                  <Calculator />
                  Calculator
                </button>
                <button onClick={() => sheet(true)}>
                  <BookOpen />
                  Reference
                </button>
              </>
            ) : (
              <button aria-pressed={annotate} onClick={() => pen(!annotate)}>
                <Highlighter />
                Annotate
              </button>
            )}
            <div className="sat-anchor">
              <button
                aria-expanded={popup === "more"}
                onClick={() => toggle("more")}
              >
                <EllipsisVertical />
                More
              </button>
              {popup === "more" && (
                <div className="sat-pop sat-more">
                  <button onClick={goReview}>Go to Review Page</button>
                  <button onClick={() => open("directions")}>
                    Show directions
                  </button>
                  <button
                    onClick={() => {
                      open("");
                      exit?.();
                    }}
                  >
                    Exit without submitting
                  </button>
                  <small>The timer continues after you leave.</small>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {notice && <div role="alert">{notice}</div>}
      <div
        className="sat-body"
        ref={main}
        tabIndex={-1}
        data-split={!math && !summary}
        style={{ "--split": split + "%" } as CSSProperties}
      >
        {summary ? (
          <div className="sat-summary">
            <h2>Check your work</h2>
            <p>{toolTitle}</p>
            {grid}
            <p>After submission, you can’t return to this module.</p>
            <button className="primary" disabled={disabled} onClick={submit}>
              Submit module
            </button>
          </div>
        ) : (
          <>
            {!math && (
              <>
                <div className="sat-text" key={"text" + index}>
                  {annotate && <small>Select text to highlight it.</small>}
                  {texts.map((t) => (
                    <article key={t.id}>
                      {t.title && <h2>{t.title}</h2>}
                      <PassageText
                        text={t.text}
                        active={annotate}
                        storageKey={JSON.stringify(["sat", section.id, t.id])}
                      />
                    </article>
                  ))}
                </div>
                <div
                  className="sat-divider"
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Passage width"
                  aria-valuenow={Math.round(split)}
                  aria-valuemin={30}
                  aria-valuemax={70}
                  tabIndex={0}
                  onDoubleClick={() => resize(50)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                      e.preventDefault();
                      splitTo(split + (e.key === "ArrowLeft" ? -5 : 5));
                    }
                  }}
                  onPointerDown={(e) =>
                    e.currentTarget.setPointerCapture(e.pointerId)
                  }
                  onPointerMove={(e) => {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      const r = main.current!.getBoundingClientRect();
                      splitTo(((e.clientX - r.left) * 100) / r.width);
                    }
                  }}
                />
              </>
            )}
            <div className="sat-question" key={index}>
              <div className="sat-item">
                <div className="sat-strip">
                  <b>{index + 1}</b>
                  {!review ? (
                    <>
                      <button
                        disabled={disabled}
                        aria-pressed={flag}
                        onClick={() =>
                          onChange?.({
                            ...answers,
                            flags: { ...answers.flags, [q.id]: !flag },
                          })
                        }
                      >
                        <Bookmark fill={flag ? "currentColor" : "none"} />
                        Mark for Review
                      </button>
                      {q.kind === "mcq" && (
                        <button
                          className="sat-abc"
                          aria-label="Answer eliminator"
                          aria-pressed={eliminate}
                          onClick={() => mode(!eliminate)}
                        >
                          ABC
                        </button>
                      )}
                    </>
                  ) : (
                    flag && <Bookmark fill="currentColor" />
                  )}
                </div>
                <p className="sat-stem" id="sat-stem">
                  {!math && !linked.length && !parts && !q.stimulus
                    ? "Choose the best answer to the question in the reading pane."
                    : stem}
                </p>
                {q.kind === "mcq" && q.options.length ? (
                  <div role="radiogroup" aria-labelledby="sat-stem">
                    {q.options.map((opt, i) => {
                      const letter = String.fromCharCode(65 + i),
                        id = JSON.stringify([q.id, i]),
                        crossed = !!cuts[id],
                        chosen = value === opt;
                      return (
                        <div className="sat-option" key={id}>
                          <label
                            data-cut={crossed && !chosen}
                            data-grade={
                              graded
                                ? correct === opt
                                  ? "right"
                                  : chosen
                                    ? "wrong"
                                    : undefined
                                : undefined
                            }
                          >
                            <input
                              type="radio"
                              name={q.id}
                              disabled={!!review || disabled}
                              checked={chosen}
                              onChange={() => {
                                answer(opt);
                                cut({ ...cuts, [id]: false });
                              }}
                            />
                            <b>{letter}</b>
                            <span>{opt}</span>
                            {graded &&
                              (correct === opt ? (
                                <Check />
                              ) : chosen ? (
                                <X />
                              ) : null)}
                          </label>
                          {eliminate && (
                            <button
                              aria-label={`Eliminate ${letter}`}
                              aria-pressed={crossed}
                              disabled={disabled || chosen}
                              onClick={() => cut({ ...cuts, [id]: !crossed })}
                            >
                              {crossed ? "Undo" : <s>{letter}</s>}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <label className="sat-entry">
                    Your answer
                    <input
                      autoComplete="off"
                      disabled={disabled || !!review}
                      value={value}
                      onChange={(e) => answer(e.target.value)}
                    />
                  </label>
                )}
                {graded && (
                  <div className="sat-reason">
                    <strong>Correct answer</strong> {correct}
                    <p>Your answer: {value || "Unanswered"}</p>
                    {graded.rationale && (
                      <>
                        <h3>Rationale</h3>
                        {graded.rationale}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="sat-bottom">
        {review ? (
          <button
            className="round"
            aria-label="Previous"
            disabled={!index}
            onClick={() => jump(index - 1)}
          >
            <ChevronLeft />
          </button>
        ) : (
          <strong>{name}</strong>
        )}
        <div className="sat-anchor">
          <button
            className="primary"
            aria-expanded={popup === "jump"}
            onClick={() => toggle("jump")}
          >
            Question {index + 1} of {count} <ChevronUp />
          </button>
          {popup === "jump" && (
            <div className="sat-pop sat-jump">
              <h2>Jump to question</h2>
              {grid}
              {!review && (
                <button className="outline" onClick={goReview}>
                  Go to Review Page
                </button>
              )}
            </div>
          )}
        </div>
        <div>
          {review ? (
            <button
              className="round"
              aria-label="Next"
              disabled={last}
              onClick={() => jump(index + 1)}
            >
              <ChevronRight />
            </button>
          ) : summary ? (
            <button onClick={() => jump(index)}>Back</button>
          ) : (
            <>
              {index > 0 && (
                <button onClick={() => jump(index - 1)}>Back</button>
              )}
              <button
                className="primary"
                onClick={() => (last ? goReview() : jump(index + 1))}
              >
                {last ? "Review & Submit" : "Next"}
              </button>
            </>
          )}
        </div>
      </div>
      {graph && <Graph close={() => calc(false)} />}
      {reference && <Reference close={() => sheet(false)} />}
    </div>
  );
}
