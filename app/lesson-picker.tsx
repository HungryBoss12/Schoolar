import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { motion } from "motion/react";
import { useQuiet } from "./motion-ui";
import { easeOutQuint } from "./motion";

export function dateKey(day: Date) {
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, "0"),
    String(day.getDate()).padStart(2, "0"),
  ].join("-");
}

type Options = {
  details: ReactNode;
  slotsFor: (key: string) => { value: string; label: string }[];
  date: string;
  time: string;
  chooseDay: (date: string) => void;
  chooseTime: (time: string) => void;
  latest?: string;
  review: boolean;
  onReview: () => void;
  children: ReactNode;
};
export function LessonPicker({
  details,
  slotsFor,
  date,
  time,
  chooseDay,
  chooseTime,
  latest,
  review,
  onReview,
  children,
}: Options) {
  const [month, setMonth] = useState(() =>
    date ? new Date(date + "T00:00:00") : new Date(),
  );
  const year = month.getFullYear(),
    index = month.getMonth();
  const first = new Date(year, index, 1);
  const last = new Date(year, index + 1, 0);
  const today = dateKey(new Date());
  const slots = slotsFor(date);
  const selected = slots.find((slot) => slot.value === time);
  const displayDate = date
    ? new Date(date + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
  const quiet = useQuiet();
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const wasReview = useRef(false);
  useEffect(() => {
    if (review) heading.current?.focus();
    else if (wasReview.current) next.current?.focus();
    wasReview.current = review;
  }, [review]);
  function changeMonth(delta: number) {
    const start = new Date(year, index + delta, 1);
    setMonth(start);
    for (let i = 1; i <= new Date(year, index + delta + 1, 0).getDate(); i++) {
      const key = dateKey(new Date(year, index + delta, i));
      if (key >= today && slotsFor(key).length) return chooseDay(key);
    }
    chooseDay("");
  }
  return (
    <div className="lesson-picker" data-review={review}>
      <div className="booking-info">{details}</div>
      {review ? (
        <motion.div
          className="booking-review"
          initial={quiet ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: easeOutQuint }}
        >
          <h3 ref={heading} tabIndex={-1}>
            Review your lesson
          </h3>
          <strong>
            {displayDate} · {selected?.label}
          </strong>
          {children}
        </motion.div>
      ) : (
        <>
          <div className="sample-calendar">
            <div className="sample-row">
              <span aria-live="polite">
                <b>{month.toLocaleDateString("en-US", { month: "long" })}</b>{" "}
                {year}
              </span>
              <button
                type="button"
                aria-label="Previous month"
                disabled={dateKey(first) <= today}
                onClick={() => changeMonth(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                disabled={!!latest && dateKey(last) >= latest}
                onClick={() => changeMonth(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="sample-days" role="group" aria-label="Choose date">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <span key={d}>{d}</span>
              ))}
              {Array.from({ length: last.getDate() }, (_, i) => {
                const day = new Date(year, index, i + 1),
                  key = dateKey(day);
                return (
                  <button
                    type="button"
                    key={key}
                    aria-label={day.toLocaleDateString("en-US", {
                      dateStyle: "full",
                    })}
                    style={{
                      gridColumnStart: i === 0 ? first.getDay() + 1 : undefined,
                    }}
                    disabled={key < today || !slotsFor(key).length}
                    aria-pressed={date === key}
                    onClick={() => chooseDay(key)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sample-times">
            <strong aria-live="polite">{displayDate || "Choose date"}</strong>
            <div
              className="sample-slots"
              role="group"
              aria-label="Choose a time"
            >
              {slots.length ? (
                slots.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => chooseTime(s.value)}
                    aria-pressed={s.value === time}
                  >
                    {s.label}
                    {s.value === time && <Check size={16} />}
                  </button>
                ))
              ) : (
                <p>No times on this date.</p>
              )}
            </div>
            <button
              type="button"
              ref={next}
              className="btn dark"
              disabled={!selected}
              onClick={onReview}
            >
              Continue
            </button>
          </div>
        </>
      )}
    </div>
  );
}
