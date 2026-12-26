import { useEffect, useRef, useState, type ReactNode } from "react";
import { sections, type Exam, type State } from "./model";
import { act } from "schoolar-api";
import {
  Headphones,
  BookOpen,
  PenLine,
  Mic,
  Plus,
  Clock,
  Armchair,
  CalendarDays,
} from "lucide-react";

type Props = {
  state: State;
  refresh: () => Promise<void>;
  send: (
    action: string,
    data: FormData | Record<string, string | number>,
    done?: (s: State) => void,
  ) => void;
  login: ReactNode;
  loading: boolean;
};
const exam = [
  [
    "Listening",
    "Listen to the recording played in the room. Enter your answers in the 40 numbered spaces and check the save indicator.",
  ],
  [
    "Reading",
    "Use the passages and questions provided by your invigilator. You can revisit any of the 40 answers until you submit or time runs out.",
  ],
  [
    "Writing",
    "Write your responses to both tasks in the separate text boxes. Your drafts save as you type. Submit once you’ve reviewed both responses.",
  ],
  [
    "Speaking",
    "Meet your examiner in person. Follow their prompts for the interview, individual talk and discussion.",
  ],
];

function Sheet({ exam, refresh }: { exam: Exam; refresh: Props["refresh"] }) {
  const { part } = exam,
    paper = exam.seats[0].papers.find((p) => p.part === part);
  const version = useRef(0),
    timer = useRef<number>(0),
    [status, set] = useState(""),
    pending = useRef(Promise.resolve());
  useEffect(() => () => clearTimeout(timer.current), []);
  function save(form: HTMLFormElement, final = false) {
    clearTimeout(timer.current);
    const current = ++version.current;
    const data = new FormData(form);
    data.set("action", "paper");
    data.set("id", String(exam.id));
    data.set("part", String(part));
    data.set("final", final ? "yes" : "no");
    set("Saving…");
    pending.current = pending.current.then(async () => {
      try {
        const r = await act(data);
        if (current === version.current) set(r.error || "Saved");
        if (final) await refresh();
      } catch {
        set("Connection lost. Save again.");
      }
    });
  }
  if (paper?.submitted) return <p>Submitted. Wait for the invigilator.</p>;
  return (
    <form
      onChange={(e) => {
        const form = e.currentTarget;
        clearTimeout(timer.current);
        version.current++;
        set("Unsaved changes");
        timer.current = window.setTimeout(() => save(form), 400);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm("Submit and lock these answers?"))
          save(e.currentTarget, true);
      }}
    >
      <p>
        Use the material provided in the room. When time runs out, your last
        saved answers are locked.
      </p>
      <div className={part === 2 ? "writing" : "answers"}>
        {Array.from({ length: part === 2 ? 2 : 40 }, (_, i) => {
          const props = {
            maxLength: part === 2 ? 20000 : 100,
            name: "q" + i,
            defaultValue: paper?.answers[i] || "",
          };
          return (
            <label key={i}>
              {part === 2 ? "Task " + (i + 1) : i + 1}
              {part === 2 ? (
                <textarea rows={12} {...props} />
              ) : (
                <input {...props} />
              )}
            </label>
          );
        })}
      </div>
      <div className="between">
        <button type="button" onClick={(e) => save(e.currentTarget.form!)}>
          Save draft
        </button>
        <small aria-live="polite">
          <span key={status}>{status}</span>
        </small>
        <button disabled={status === "Saving…"} className="btn dark">
          Submit
        </button>
      </div>
    </form>
  );
}
function Sitting({
  exam: e,
  send,
  refresh,
  state,
  loading,
}: Props & { exam: Exam }) {
  const [now, time] = useState(state.serverTime),
    [seat, pick] = useState(0);
  useEffect(() => {
    const origin = performance.now();
    time(state.serverTime);
    const id = setInterval(
      () => time(state.serverTime + performance.now() - origin),
      1000,
    );
    return () => clearInterval(id);
  }, [state.serverTime]);
  const seconds = Math.max(0, Math.ceil((e.deadline - now) / 1000)),
    admin = state.user!.admin,
    next = e.part + 1;
  const selected = e.seats.find((x) => x.number === seat);
  return (
    <div className="panel">
      <h3>{e.title}</h3>
      <p>
        {new Date(e.scheduled).toLocaleString()} · {e.room}
      </p>
      {!admin && (
        <h3>
          <Armchair size={20} /> Seat {e.seats[0].number}
        </h3>
      )}
      <div key={e.part} className="row status">
        <Clock size={18} />
        {e.part === -1
          ? "Waiting for the invigilator"
          : e.part === 4
            ? "Sitting complete"
            : sections[e.part] +
              " · " +
              (seconds
                ? Math.floor(seconds / 60) +
                  ":" +
                  String(seconds % 60).padStart(2, "0")
                : "Time up")}
      </div>
      {admin ? (
        <>
          <details open={e.part === -1}>
            <summary>
              Seats · {e.seats.length} / {e.capacity}
            </summary>
            <div className="seats">
              {Array.from({ length: e.capacity }, (_, i) => (
                <button
                  key={i}
                  className={
                    (seat === i + 1 ? "selected " : "") +
                    (e.seats.some((s) => s.number === i + 1) ? "assigned" : "")
                  }
                  onClick={() => pick(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            {selected ? (
              <div className="panel">
                <b>
                  Seat {seat} · {selected.name || "Unregistered"}
                </b>
                <p>{selected.email}</p>
                {e.part === -1 ? (
                  <button
                    onClick={() => send("unseat", { id: e.id, number: seat })}
                  >
                    Remove student
                  </button>
                ) : selected.papers.length ? (
                  selected.papers.map((p) => (
                    <details key={p.part}>
                      <summary>
                        {sections[p.part]} ·{" "}
                        {p.submitted
                          ? "Submitted"
                          : e.part === p.part && seconds
                            ? "Draft"
                            : "Locked"}
                      </summary>
                      {p.answers.map((answer, i) => (
                        <p key={i}>
                          {i + 1}. {answer || "—"}
                        </p>
                      ))}
                    </details>
                  ))
                ) : (
                  "No answers saved"
                )}
              </div>
            ) : e.part === -1 && seat ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  data.set("id", String(e.id));
                  data.set("number", String(seat));
                  send("seat", data, () => pick(0));
                }}
              >
                <label>
                  Student email for seat {seat}
                  <input required type="email" name="email" />
                </label>
                <button className="btn dark" disabled={loading}>
                  Assign seat
                </button>
              </form>
            ) : (
              <p>
                Select a seat to{" "}
                {e.part === -1
                  ? "assign a student"
                  : "view their answer sheets"}
                .
              </p>
            )}
          </details>
          {next <= 4 && (
            <form
              key={next}
              onSubmit={(event) => {
                event.preventDefault();
                if (
                  confirm(
                    "Continue? This locks " +
                      (next === 0 ? "seating" : "the current section") +
                      ".",
                  )
                )
                  send("advance", {
                    part: next,
                    id: e.id,
                    minutes: String(
                      new FormData(event.currentTarget).get("minutes") || 1,
                    ),
                  });
              }}
            >
              {next < 4 && (
                <label>
                  {sections[next]} duration in minutes
                  <input
                    type="number"
                    min="1"
                    max="180"
                    required
                    defaultValue={[40, 60, 60, 14][next]}
                    name="minutes"
                  />
                </label>
              )}
              <button
                disabled={loading || !e.seats.length}
                className="btn dark"
              >
                {next === 4 ? "Finish sitting" : "Start " + sections[next]}
              </button>
            </form>
          )}
        </>
      ) : e.part === 3 ? (
        <p>
          Speaking takes place in person. Follow your examiner’s instructions.
        </p>
      ) : e.part >= 0 && e.part < 3 && seconds > 0 ? (
        <Sheet key={e.part} exam={e} refresh={refresh} />
      ) : null}
    </div>
  );
}
export default function Exams(props: Props) {
  const {
    state: { user, exams },
    send,
    refresh,
    login,
    loading,
  } = props;
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => refresh().catch(() => {}), 5000);
    return () => clearInterval(timer);
  }, [user?.id]);
  return (
    <section className={user ? "sittings" : "mock-entry"}>
      {!user ? (
        <>
          <div className="seat-entry">
            <div className="pass-header">
              <Armchair size={24} /> School exam pass
            </div>
            <div className="pass-copy">
              <h2>Find your seat</h2>
              <p>
                Log in with the email you gave your school to see your room,
                seat and start time.
              </p>
            </div>
            <div className="pass-action">{login}</div>
          </div>
          <div className="parts">
            <h2>What to expect</h2>
            <p>Open each section to see how it works.</p>
            {exam.map(([name, info], i) => {
              const Icon = [Headphones, BookOpen, PenLine, Mic][i];
              return (
                <details name="parts" key={name}>
                  <summary>
                    <Icon size={21} />
                    {name}
                    <Plus size={18} />
                  </summary>
                  <p>{info}</p>
                </details>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <h2>{user.admin ? "Manage sittings" : "My sittings"}</h2>
          <p>
            {user.admin
              ? "Assign seats by email and verify students in person. Provide the papers and audio, then start each section for the room."
              : "Check your room and seat below. Your invigilator will start each section."}
          </p>
          {user.admin && (
            <details className="panel">
              <summary>
                <CalendarDays size={18} /> Schedule a mock
              </summary>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = event.currentTarget,
                    data = new FormData(form);
                  data.set(
                    "date",
                    String(new Date(String(data.get("date"))).getTime()),
                  );
                  send("schedule", data, () => {
                    form.reset();
                    form.closest("details")!.open = false;
                  });
                }}
              >
                <label>
                  Exam name
                  <input required maxLength={80} name="title" />
                </label>
                <label>
                  Room
                  <input required name="room" maxLength={50} />
                </label>
                <label>
                  Local date and time
                  <input type="datetime-local" name="date" required />
                </label>
                <label>
                  Seats
                  <input
                    type="number"
                    name="capacity"
                    min="1"
                    max="200"
                    defaultValue={20}
                    required
                  />
                </label>
                <button className="btn dark" disabled={loading}>
                  Create sitting
                </button>
              </form>
            </details>
          )}
          {!exams.length && (
            <div className="panel">
              No sittings{" "}
              {user.admin ? "scheduled" : "assigned to " + user.email} yet.
            </div>
          )}
          {exams.map((e) => (
            <Sitting key={e.id} {...props} exam={e} />
          ))}
        </>
      )}
    </section>
  );
}
