import { motion } from "motion/react";
import { easeOutQuint } from "./motion";
import { Fill, useQuiet } from "./motion-ui";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  GraduationCap,
  Pencil,
} from "lucide-react";
import { readLocal, writeLocal } from "./entry";
import { useValidation } from "./fields";
import type { State } from "./model";

const topics = [
  "Subject and certificate",
  "About your lessons",
  "Daily availability",
  "Review your application",
];
const blank = { subject: "", certificate: "", link: "", bio: "", rate: "" };
type Answers = typeof blank;
type Draft = { answers: Answers; hours: number[]; step: number };
type Application = State["applications"][number];
const fields = [
  ["subject", "Subject", 50, "e.g. Mathematics"],
  ["certificate", "Certificate and result", 100, "e.g. SAT Math 800"],
  ["link", "Certificate verification link", 1000, "https://"],
  ["bio", "About your lessons", 500, "What can students work on with you?"],
  ["rate", "Hourly rate (USD)", 3, "1–500"],
] as const;
function resume(key: string, previous?: Application): Draft {
  const draft = readLocal<Draft>(key);
  if (
    draft &&
    Number.isInteger(draft.step) &&
    topics[draft.step] &&
    Array.isArray(draft.hours) &&
    draft.hours.every((h) => Number.isInteger(h) && h >= 0 && h < 24) &&
    fields.every(([name]) => typeof draft.answers?.[name] === "string")
  )
    return draft;
  if (previous) {
    const { subject, certificate, link, bio, rate, hours } = previous;
    return {
      step: 0,
      answers: { subject, certificate, link, bio, rate: String(rate) },
      hours: hours.split(",").map(Number),
    };
  }
  return { step: 0, answers: blank, hours: [] };
}

// Each selectable start is a recurring UTC hour. Move its label, not its value,
// including in zones whose offset isn't a whole hour.
function dailySlots() {
  const offset = new Date().getTimezoneOffset();
  const clock = (n: number) => String(n).padStart(2, "0");
  return Array.from({ length: 24 }, (_, utc) => {
    const minute = (utc * 60 - offset + 1440) % 1440;
    return {
      utc,
      minute,
      local: clock(Math.floor(minute / 60)) + ":" + clock(minute % 60),
      universal: clock(utc) + ":00 UTC",
    };
  }).sort((a, b) => a.minute - b.minute);
}

export function TutorApplication({
  user,
  previous,
  loading,
  submit,
  leave,
}: {
  user: NonNullable<State["user"]>;
  previous?: Application;
  loading: boolean;
  submit: (data: FormData, success: () => void) => void;
  leave: () => void;
}) {
  const key = "schoolar:application:v1:" + user.id;
  const [draft, set] = useState(() => resume(key, previous));
  const { step, answers, hours } = draft;
  const [slots] = useState(dailySlots);
  const [saved, save] = useState<boolean | null>(() =>
    readLocal<Draft>(key) ? true : null,
  );
  const quiet = useQuiet();
  const [backward, reverse] = useState(false);
  const [hoursError, flag] = useState(false);
  const { field, help, validate, clear } = useValidation();
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const selected = slots.filter((s) => hours.includes(s.utc));
  function update(next: Draft) {
    set(next);
    save(writeLocal(key, next));
  }
  function jump(next: number) {
    clear();
    flag(false);
    reverse(next < step);
    moved.current = true;
    update({ ...draft, step: next });
  }
  useEffect(() => {
    if (moved.current) {
      title.current?.focus({ preventScroll: true });
      title.current
        ?.closest(".application-flow")
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [step]);
  function change(name: keyof Answers, value: string) {
    update({ ...draft, answers: { ...answers, [name]: value } });
  }
  function entry([name, label, limit, placeholder]: (typeof fields)[number]) {
    const props = {
      ...field(name),
      required: true,
      autoComplete: "off",
      placeholder,
      value: answers[name],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => change(name, e.target.value),
    };
    return (
      <div className="entry-field" key={name}>
        <label htmlFor={props.id}>{label}</label>
        {name === "bio" ? (
          <textarea {...props} maxLength={limit} />
        ) : name === "rate" ? (
          <input
            {...props}
            type="number"
            inputMode="numeric"
            min="1"
            max="500"
            step="1"
          />
        ) : (
          <input
            {...props}
            type={name === "link" ? "url" : "text"}
            inputMode={name === "link" ? "url" : "text"}
            maxLength={limit}
          />
        )}
        {help(
          name,
          name === "link"
            ? "School staff use this link to verify your result."
            : name === "bio"
              ? answers.bio.length + " / 500 characters"
              : name === "rate"
                ? "Choose a whole dollar amount from $1 to $500."
                : null,
        )}
      </div>
    );
  }
  return (
    <section className="application-flow">
      <div className="between">
        <h1>
          Become a <em>tutor</em>
        </h1>
        <button onClick={leave} disabled={loading}>
          Exit to dashboard
        </button>
      </div>
      <div className="application-layout">
        <form
          className="panel application-form"
          aria-busy={loading}
          noValidate
          onKeyDown={(e) => {
            if (
              e.repeat &&
              e.key === "Enter" &&
              !(e.target instanceof HTMLTextAreaElement)
            )
              e.preventDefault();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (loading || !validate(e.currentTarget)) return;
            if (step === 2 && !hours.length) {
              flag(true);
              e.currentTarget
                .querySelector<HTMLInputElement>('[name="hours"]')
                ?.focus();
              return;
            }
            if (step < 3) {
              jump(step + 1);
              return;
            }
            const form = new FormData();
            for (const [name] of fields) form.set(name, answers[name].trim());
            for (const { utc } of selected) form.append("hours", String(utc));
            submit(form, () => writeLocal(key, null));
          }}
        >
          <div className="between step-meta">
            <span role="status" aria-live="polite">
              Step {step + 1} of 4
            </span>
            <small>
              {saved === false
                ? "Draft storage unavailable"
                : saved
                  ? "Draft saved on this device"
                  : ""}
            </small>
          </div>
          <div className="entry-progress">
            <Fill inline fraction={(step + 1) / 4} />
          </div>
          <motion.div
            initial={quiet ? false : { opacity: 0, x: backward ? -4 : 4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.24, ease: easeOutQuint }}
            className={"step-content" + (backward ? " step-back" : "")}
            key={step}
          >
            <h2 ref={title} tabIndex={-1}>
              {topics[step]}
            </h2>
            {step === 0 && fields.slice(0, 3).map(entry)}
            {step === 1 && fields.slice(3).map(entry)}
            {step === 2 && (
              <>
                <p id="time-zone">
                  Select one-hour start times in <strong>{timeZone}</strong>.
                  These repeat daily at the UTC times shown. Local times can
                  change with daylight saving.
                </p>
                <fieldset
                  className="slot-grid"
                  aria-describedby="time-zone time-error"
                >
                  <legend>Choose at least one start time</legend>
                  {slots.map(({ utc, local, universal }) => {
                    const active = hours.includes(utc);
                    return (
                      <label key={utc}>
                        <input
                          type="checkbox"
                          name="hours"
                          value={utc}
                          checked={active}
                          aria-invalid={hoursError}
                          aria-describedby="time-error"
                          onChange={() => {
                            flag(false);
                            update({
                              ...draft,
                              hours: active
                                ? hours.filter((h) => h !== utc)
                                : [...hours, utc],
                            });
                          }}
                        />
                        <span>
                          {active && <Check size={13} aria-hidden />}
                          {local}
                        </span>
                        <small>{universal}</small>
                      </label>
                    );
                  })}
                </fieldset>
                <span id="time-error" role="alert">
                  {hoursError ? "Choose at least one available hour." : ""}
                </span>
              </>
            )}
            {step === 3 && (
              <>
                <p>
                  Check your answers before sending them to school staff for
                  review.
                </p>
                <dl className="application-review">
                  {fields.map(([name, label], i) => (
                    <div key={name}>
                      <dt>{label}</dt>
                      <dd>
                        {name === "rate"
                          ? "$" + answers.rate + " / hour"
                          : answers[name]}
                      </dd>
                      <dd>
                        <button
                          type="button"
                          aria-label={"Edit " + label}
                          onClick={() => jump(i < 3 ? 0 : 1)}
                        >
                          <Pencil size={15} /> Edit
                        </button>
                      </dd>
                    </div>
                  ))}
                  <div>
                    <dt>Daily availability · {timeZone}</dt>
                    <dd>
                      {selected.map((s) => (
                        <span key={s.utc}>
                          {s.local} ({s.universal})
                        </span>
                      ))}
                    </dd>
                    <dd>
                      <button
                        type="button"
                        aria-label="Edit availability"
                        onClick={() => jump(2)}
                      >
                        <Pencil size={15} /> Edit
                      </button>
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </motion.div>
          <div className="entry-actions">
            {step > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={() => jump(step - 1)}
              >
                <ArrowLeft size={17} /> Back
              </button>
            )}
            <button type="submit" className="btn dark" disabled={loading}>
              {loading
                ? "Submitting…"
                : step === 3
                  ? "Submit for review"
                  : step === 2
                    ? "Review application"
                    : "Continue"}
              <ArrowRight size={17} />
            </button>
          </div>
        </form>
        <aside
          className="application-preview"
          aria-label="Tutor profile preview"
        >
          <h2>Profile preview</h2>
          <div className="panel">
            <GraduationCap size={34} aria-hidden />
            <h3>{user.name}</h3>
            <strong>{answers.subject || "Your subject"}</strong>
            <p>{answers.certificate || "Your certificate and result"}</p>
            {answers.bio && <p className="bio-excerpt">{answers.bio}</p>}
            <div className="between">
              <span>
                <Clock3 size={17} /> 1 hour
              </span>
              <b>{answers.rate ? "$" + answers.rate : "Rate in USD"}</b>
            </div>
          </div>
          <p>
            Your profile appears in Find tutors after school staff approve your
            certificate.
          </p>
        </aside>
      </div>
    </section>
  );
}
