"use client";
import SchoolarLogo from "./brand/SchoolarLogo";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowRight,
  ArrowUp,
  Headphones,
  Clock3,
  ShieldCheck,
  ArrowUpRight,
  Heart,
  Star,
  BadgeCheck,
  Menu,
  X,
  Search,
  GraduationCap,
  CalendarDays,
  UserRound,
} from "lucide-react";
import { type State, type Tutor } from "./model";
import { act, busySlots, loadState } from "schoolar-api";
import AuthDialog from "./auth-dialog";
import { reduceMotion, viewMotion } from "./motion";
import { AnimatePresence, motion } from "motion/react";
import { ScrollBrand, Count, Headline, useQuiet } from "./motion-ui";
import { Selection } from "./metal";
import {
  consumeCallback,
  progress,
  remember,
  type AuthStart,
  type Intent,
  type Choice,
} from "./entry";
import {
  ApplicationStatus,
  EmptyState,
  FirstLesson,
  IntentStep,
  TeachGate,
} from "./first-session";
import { TutorApplication } from "./tutor-application";
import Landing, { MockDesk, Subjects } from "./landing";
import Hero from "./hero";
import { dateKey, LessonPicker } from "./lesson-picker";

const navigation = {
  home: "Home",
  tutors: "Find tutors",
  mocks: "Mock tests",
  teach: "Become a tutor",
  account: "Dashboard",
};
type Page = keyof typeof navigation;
const date = (v: number) =>
  new Date(v).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function scrollToSection(destination: "top" | "faq") {
  const target = document.querySelector<HTMLElement>(
    destination === "top" ? "header button" : ".handbook summary",
  );
  target?.focus({ preventScroll: true });
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
  if (destination === "top") window.scrollTo({ top: 0, behavior });
  else target?.scrollIntoView({ block: "center", behavior });
}

function PageBanner({
  mock,
  compact,
  children,
}: {
  mock: boolean;
  compact: boolean;
  children: React.ReactNode;
}) {
  const Icon = mock ? Headphones : ShieldCheck;
  return (
    <div className={"page-banner" + (compact ? " compact" : "")}>
      <div className="frame">
        <div>
          <h1>
            <Headline>
              {mock ? "IELTS & SAT " : "Find a "}
              <em>
                <span>
                  {mock ? "mock tests" : "tutor"}
                  <svg aria-hidden="true" viewBox="0 0 300 24">
                    <path d="M2 19Q100 -7 294 9Q302 11 294 13Q141 5 4 23Z" />
                  </svg>
                </span>
              </em>
            </Headline>
          </h1>
          {!compact && (
            <p>
              {mock
                ? "Sign in as a tester and enter the code for a timed IELTS or Digital SAT sitting."
                : "Choose a verified peer tutor and book an hour that works for you."}
            </p>
          )}
          {children}
        </div>
        {!compact && (
          <div className="banner-art" aria-hidden="true">
            <img src={mock ? "/study-3.webp" : "/study-0.webp"} alt="" />
            <span className="photo-note">
              <Icon size={22} />
              {mock ? "Timed mock sitting" : "Reviewed certificates"}
            </span>
          </div>
        )}
      </div>
      <div className="tear" />
    </div>
  );
}
function Booking({ t, book }: { t: Tutor; book: (start: number) => void }) {
  const [busy, set] = useState<number[] | null>(null),
    [start, pick] = useState(0);
  const [day, setDay] = useState("");
  const [review, setReview] = useState(false);
  useEffect(() => {
    busySlots(t.id).then(set);
  }, [t.id]);
  const now = Date.now(),
    today = Math.floor(now / 86400000) * 86400000;
  const slots = Array.from({ length: 15 }, (_, d) =>
    t.hours.split(",").map((h) => today + d * 86400000 + Number(h) * 3600000),
  )
    .flat()
    .filter((v) => v > now && v < now + 14 * 86400000 && !busy?.includes(v));
  const details = (
    <>
      <div className="row">
        {t.photo && <img className="avatar" src={t.photo} alt="" />}
        <div>
          <h2>{t.name}</h2>
          {t.subject} · {t.certificate}
        </div>
      </div>
      <p>{t.bio}</p>
      <h3>1 hour · ${t.rate}</h3>
      <p>
        {t.id < 0
          ? "This is a demo tutor. Your reservation will be saved for testing only."
          : "Your email will be shared with the tutor. Arrange the lesson location and payment directly."}
      </p>

      <p>Choose a time · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
    </>
  );
  if (!busy || !slots.length)
    return (
      <div className="booking-info">
        {details}
        <p role="status">
          {busy ? "No openings in the next 14 days" : "Loading…"}
        </p>
      </div>
    );
  const options = new Map<string, { label: string; value: string }[]>();
  for (const slot of slots.sort((a, b) => a - b)) {
    const instant = new Date(slot);
    const key = dateKey(instant);
    const list = options.get(key) ?? [];
    list.push({
      value: String(slot),
      label: instant.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
    });
    options.set(key, list);
  }
  return (
    <LessonPicker
      details={details}
      slotsFor={(key) => options.get(key) ?? []}
      latest={dateKey(new Date(slots[slots.length - 1]))}
      date={day || dateKey(new Date(slots[0]))}
      time={String(start)}
      chooseDay={(key) => {
        setDay(key);
        pick(0);
      }}
      chooseTime={(value) => pick(Number(value))}
      review={review}
      onReview={() => setReview(true)}
    >
      <div className="entry-actions">
        <button onClick={() => setReview(false)}>Back</button>
        <button
          className="btn dark"
          data-ready={!!start}
          disabled={!slots.includes(start)}
          onClick={() => book(start)}
        >
          Confirm booking <ArrowRight />
        </button>
      </div>
    </LessonPicker>
  );
}
export default function Schoolar({ initial }: { initial: State }) {
  const [state, set] = useState(initial),
    [page, change] = useState<Page>("home"),
    [menu, toggle] = useState(false);
  const [modal, show] = useState<"" | "book" | AuthStart>(""),
    [teacher, select] = useState<Tutor | null>(null);
  const [query, search] = useState(""),
    [subject, filter] = useState(""),
    [saved, only] = useState(false),
    [sort, order] = useState("Featured");
  const [error, warn] = useState(""),
    [loading, wait] = useState(false);
  const [choosing, choose] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const destination = useRef<Page>("home");
  const quiet = useQuiet();
  const scene = quiet ? {} : viewMotion;
  const closing = useRef<Animation | null>(null);
  const { user, favorites, lessons, applications } = state;
  const tutors = state.tutors.filter((tutor) => tutor.id >= 0);
  const application = applications.find((a) => a.id === user?.id);
  useEffect(() => {
    let active = true;
    if (initial.serverTime === 0)
      loadState()
        .then((s) => {
          if (active) set((prev) => (prev.serverTime === 0 ? s : prev));
        })
        .catch(() => {
          if (active) warn("Could not load your account. Refresh to retry.");
        });
    return () => {
      active = false;
    };
  }, [initial]);
  function close() {
    show("");
    warn("");
  }
  function dismiss() {
    const el = dialog.current!;
    if (reduceMotion() || !el.animate) return close();
    if (closing.current) return;
    el.dataset.closing = "";
    const fade = el.animate(
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(.98)" },
      ],
      { duration: 120, easing: "ease-out" },
    );
    closing.current = fade;
    fade.onfinish = close;
  }
  useEffect(() => {
    closing.current?.cancel();
    closing.current = null;
    const el = dialog.current!;
    delete el.dataset.closing;
    if (modal) {
      if (!el.open) el.showModal();
      if (modal !== "book") el.querySelector("input")?.focus();
    } else el.close();
  }, [modal]);
  function move(next: Page, source: "link" | "history" | "intent" | "saved") {
    destination.current = next;
    close();
    choose(source === "intent");
    toggle(false);
    change(next);
    if (next === "tutors" && source !== "history") {
      search("");
      filter("");
      only(source === "saved");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    function readPage(): Page {
      const hash = location.hash.slice(1);
      return Object.hasOwn(navigation, hash) ? (hash as Page) : "home";
    }
    function navigate() {
      const next = readPage();
      if (destination.current !== next) move(next, "history");
    }
    destination.current = readPage();
    change(destination.current);
    const start = consumeCallback();
    if (start) show(start);
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (user && page === "tutors" && tutors.length)
      remember(user.id, { visited: true });
  }, [page, user, tutors.length]);
  const focusPage = useCallback(
    (node: HTMLElement | null) => {
      if (node && page !== "home" && !dialog.current?.open)
        node.focus({ preventScroll: true });
    },
    [page, choosing],
  );
  function go(p: Page, source: "link" | "intent" | "saved" = "link") {
    location.hash = p;
    move(p, source);
  }
  function auth(
    intent: Intent = { kind: page },
    mode: "signup" | "login" = "login",
  ) {
    toggle(false);
    warn("");
    show({ mode, intent });
  }
  function finish(s: State, fresh: boolean) {
    if (!s.user || !modal || modal === "book") return;
    // A link may be opened on a shared device. Never replay another
    // address's pending booking or save after a fallback sign-in.
    const intent: Intent =
      modal.email && s.user.email.toLowerCase() !== modal.email
        ? { kind: "account" }
        : modal.intent;
    const id = s.user.id;
    set(s);
    close();
    const ask = fresh && !progress(id).choice && !s.user.admin;
    if (intent.kind === "teach") {
      if (ask) remember(id, { choice: "tutor" });
      go("teach");
    } else if (intent.kind === "save" || intent.kind === "book") {
      if (ask) remember(id, { choice: "student", visited: true });
      if (intent.kind === "save") {
        if (page !== intent.origin) go(intent.origin);
        void send("save", { id: intent.id, saved: "yes" });
      } else {
        void send("book", { id: intent.id, start: intent.start }, () =>
          go("account"),
        );
      }
    } else if (intent.kind === "mocks") {
      go("mocks");
    } else if (ask) {
      remember(id, { choice: "skip" });
      go("account", "intent");
    } else if (intent.kind === "tutors" || intent.kind === "account") {
      if (page !== intent.kind) go(intent.kind);
    } else if (fresh || modal.exchange || modal.mode === "reset") go("account");
  }
  function decide(choice: Choice) {
    if (user) remember(user.id, { choice });
    go(choice === "tutor" ? "teach" : "account");
  }
  async function send(
    action: string,
    values: FormData | Record<string, string | number> = {},
    done?: (s: State) => void,
  ) {
    if (loading) return;
    const form = values instanceof FormData ? values : new FormData();
    if (!(values instanceof FormData))
      for (const [k, v] of Object.entries(values)) form.set(k, String(v));
    form.set("action", action);
    wait(true);
    warn("");
    try {
      const r = await act(form);
      if (r.state) {
        set(r.state);
        done?.(r.state);
      } else warn(r.error || "Try again.");
    } catch {
      warn("Could not connect. Please try again.");
    } finally {
      wait(false);
    }
  }
  function resetFilters() {
    search("");
    filter("");
    only(false);
    order("Featured");
  }
  function cards(list: Tutor[], filterKey: string) {
    return (
      <div className="cards" key={filterKey}>
        {list.map((t) => {
          const liked = favorites.includes(t.id);
          const save = (s: State) =>
            send("save", {
              id: t.id,
              saved: s.favorites.includes(t.id) ? "no" : "yes",
            });
          return (
            <article key={t.id}>
              <button
                className="card"
                onClick={() => {
                  select(t);
                  show("book");
                }}
              >
                <div className="picture">
                  {t.photo ? (
                    <img src={t.photo} alt={t.name} />
                  ) : (
                    <GraduationCap size={72} />
                  )}
                  <span>{t.subject}</span>
                </div>
                <div className="info">
                  <h3>
                    {t.name} <BadgeCheck size={20} />
                  </h3>
                  <p>{t.certificate}</p>
                  <div className="between">
                    <span className="rating">
                      {t.rating ? (
                        <>
                          <Star
                            size={16}
                            fill="var(--lime)"
                            stroke="var(--ink)"
                            strokeWidth={1.4}
                          />{" "}
                          {t.rating} <small>({t.reviews})</small>
                        </>
                      ) : (
                        "New tutor"
                      )}
                    </span>
                    <span>
                      <b>${t.rate}</b> / hr
                    </span>
                  </div>
                  {page === "tutors" && (
                    <span className="view-lesson">
                      <Clock3 size={16} /> 60 min <b>View times</b>{" "}
                      <ArrowRight size={16} />
                    </span>
                  )}
                </div>
              </button>
              <button
                className={"like " + (liked ? "liked" : "")}
                aria-label={(liked ? "Unsave " : "Save ") + t.name}
                onClick={() =>
                  user
                    ? save(state)
                    : auth({
                        kind: "save",
                        id: t.id,
                        origin: page === "home" ? "home" : "tutors",
                      })
                }
              >
                <Heart
                  key={String(liked)}
                  size={19}
                  fill={liked ? "currentColor" : "none"}
                />
              </button>
            </article>
          );
        })}
      </div>
    );
  }
  const directory = page === "tutors" || page === "mocks";
  const visible = tutors
    .filter(
      (t) =>
        (!saved || favorites.includes(t.id)) &&
        (!subject || subject === t.subject) &&
        [t.name, t.subject, t.certificate]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Featured"
        ? 0
        : sort === "Lowest price"
          ? a.rate - b.rate
          : b.rate - a.rate,
    );
  const login = (
    <button className="btn dark" onClick={() => auth()}>
      Log in to continue <ArrowRight />
    </button>
  );
  return (
    <>
      <div
        className={
          "top " +
          (page === "home"
            ? "landing"
            : directory
              ? "directory entry-top"
              : page === "teach" || !user
                ? "entry-top"
                : "")
        }
      >
        <header
          className="frame"
          onKeyDown={(event) => {
            if (menu && event.key === "Escape") {
              toggle(false);
              event.currentTarget
                .querySelector<HTMLButtonElement>(".mobile")
                ?.focus();
            }
          }}
        >
          <button onClick={() => go("home")} aria-label="Schoolar home">
            <ScrollBrand size={48} className="site-logo" />
          </button>
          <nav aria-label="Main navigation" className={menu ? "open" : ""}>
            {(["home", "tutors", "mocks", "teach"] as Page[]).map((k) => (
              <button
                key={k}
                aria-current={page === k ? "page" : undefined}
                onClick={() => go(k)}
              >
                {page === k && <Selection id="main-page" />}
                {navigation[k]}
              </button>
            ))}
          </nav>
          <div className="row actions">
            {user ? (
              <button
                aria-current={page === "account" ? "page" : undefined}
                className="btn mint"
                onClick={() => go("account")}
              >
                <UserRound size={17} />
                Dashboard
              </button>
            ) : (
              <>
                <button onClick={() => location.assign("/login")}>
                  Log in
                </button>
                <button
                  className="btn mint"
                  onClick={() => location.assign("/register")}
                >
                  Sign up <ArrowUpRight size={17} />
                </button>
              </>
            )}
            <button
              className="mobile"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={(event) => {
                if (!menu && event.detail === 0) {
                  const header = event.currentTarget.closest("header");
                  requestAnimationFrame(() =>
                    header
                      ?.querySelector<HTMLButtonElement>("nav button")
                      ?.focus(),
                  );
                }
                toggle(!menu);
              }}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </header>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={page} {...scene}>
            {directory && (
              <PageBanner
                key={page}
                mock={page === "mocks"}
                compact={page === "mocks" && !!user}
              >
                {page === "tutors" && (
                  <label className="tutor-search">
                    <Search size={20} />
                    <input
                      type="search"
                      aria-label="Search tutors by name, subject or certificate"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                      placeholder="Name, subject or certificate"
                    />
                  </label>
                )}
              </PageBanner>
            )}
            {page === "home" && <Hero go={go} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          {...scene}
          ref={focusPage}
          className={
            "frame " +
            page +
            (directory || page === "teach" || (page === "account" && !user)
              ? " river-entry"
              : "")
          }
          key={page}
          tabIndex={-1}
        >
          <>
            {error && !modal && (
              <div role="alert">
                <button onClick={() => warn("")}>{error} ×</button>
              </div>
            )}
            {page === "home" && (
              <Landing
                key="landing"
                ready={state.serverTime !== 0}
                tutors={tutors}
                go={go}
                cards={cards}
              />
            )}
            {directory && state.serverTime === 0 && !error && (
              <div className="directory-loading" role="status">
                {page === "tutors"
                  ? "Loading tutors…"
                  : "Loading exam details…"}
              </div>
            )}
            {page === "tutors" && state.serverTime !== 0 && (
              <>
                <div className="directory-tools">
                  <Subjects
                    subjects={Array.from(new Set(tutors.map((t) => t.subject)))}
                    active={subject}
                    pick={filter}
                  />
                  <div className="sort-tools">
                    <select
                      aria-label="Sort"
                      value={sort}
                      onChange={(e) => {
                        const value = e.target.value;
                        order(value);
                      }}
                    >
                      <option>Featured</option>
                      <option>Lowest price</option>
                      <option>Highest price</option>
                    </select>
                    <button
                      className="saved-filter"
                      aria-pressed={saved}
                      onClick={() => only(!saved)}
                    >
                      <Heart size={18} fill={saved ? "currentColor" : "none"} />{" "}
                      Saved
                    </button>
                  </div>
                </div>
                <div className="between results">
                  <h2 aria-live="polite">
                    {saved
                      ? "Saved"
                      : !subject
                        ? query.trim()
                          ? "Matching"
                          : "Available"
                        : subject}{" "}
                    {visible.length === 1 ? "tutor" : "tutors"}{" "}
                    <small>
                      <Count value={visible.length} />
                    </small>
                  </h2>
                  {visible.length > 0 &&
                    (saved || query || subject || sort !== "Featured") && (
                      <button onClick={resetFilters}>Reset filters</button>
                    )}
                </div>
                {visible.length ? (
                  cards(visible, JSON.stringify([query, subject, saved, sort]))
                ) : (
                  <EmptyState
                    kind={
                      saved && !favorites.length
                        ? "saved"
                        : saved || query.trim() || subject
                          ? "filtered"
                          : "roster"
                    }
                    action={
                      saved || query.trim() || subject
                        ? resetFilters
                        : () => go("teach")
                    }
                  />
                )}
              </>
            )}
            {page === "mocks" && <MockDesk />}
            {page === "teach" &&
              (!state.serverTime ? (
                <p role="status">Loading application…</p>
              ) : !user ? (
                <TeachGate start={(mode) => auth({ kind: "teach" }, mode)} />
              ) : application && application.status !== "declined" ? (
                <section>
                  <h2>
                    Become a <em>tutor</em>
                  </h2>
                  <ApplicationStatus
                    application={application}
                    reapply={() => go("teach")}
                  />
                </section>
              ) : (
                <TutorApplication
                  key={user.id}
                  user={user}
                  previous={application}
                  loading={loading}
                  leave={() => go("account")}
                  submit={(data, clear) =>
                    send("apply", data, () => {
                      clear();
                      go("account");
                    })
                  }
                />
              ))}
            {page === "account" && choosing && user && (
              <IntentStep choose={decide} />
            )}
            {page === "account" && !choosing && (
              <section className="dashboard">
                {!state.serverTime ? (
                  <p role="status">Loading dashboard…</p>
                ) : user ? (
                  <>
                    <span className="eyebrow">Dashboard</span>
                    <div className="between">
                      <h2>{user.name}</h2>
                      <button
                        onClick={() => send("logout", {}, () => go("home"))}
                      >
                        Log out
                      </button>
                    </div>
                    <p>{user.email}</p>
                    <button className="btn dark" onClick={() => go("mocks")}>
                      <CalendarDays size={18} />
                      {user.admin ? "Manage mock tests" : "My mock tests"}
                    </button>
                    {!application && (
                      <FirstLesson
                        key={user.id}
                        state={state}
                        browse={(savedOnly) => {
                          go("tutors", savedOnly ? "saved" : "link");
                        }}
                      />
                    )}
                    {application && (
                      <ApplicationStatus
                        application={application}
                        reapply={() => go("teach")}
                      />
                    )}
                    {applications
                      .filter((a) => a.id !== user.id)
                      .map((a) => (
                        <div className="panel" key={a.id}>
                          <h3>{a.name} · Tutor application</h3>
                          <p>
                            {a.subject} · {a.certificate} · {a.status}
                          </p>
                          {a.id !== user.id && user.admin && (
                            <>
                              <p>{a.bio}</p>
                              <a href={a.link} target="_blank" rel="noreferrer">
                                Review certificate ↗
                              </a>
                              <div className="buttons">
                                {["approve", "decline"].map((decision) => (
                                  <button
                                    className="btn dark"
                                    key={decision}
                                    onClick={() =>
                                      send("review", { id: a.id, decision })
                                    }
                                  >
                                    {decision}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    <h3>My lessons</h3>
                    {!lessons.length && (
                      <EmptyState kind="lessons" action={() => go("tutors")} />
                    )}
                    {lessons.map((l) => (
                      <div key={l.id} className="panel">
                        <b>
                          {l.teaching ? "Teaching " + l.student : l.teacher} · $
                          {l.rate}
                        </b>
                        <p>
                          {date(l.start)} · 1 hour
                          <br />
                          {l.teaching ? l.email : l.contact || "Demo booking"}
                        </p>
                        {l.start > Date.now() && (
                          <button
                            onClick={() =>
                              confirm("Cancel this lesson?") &&
                              send("cancel", { id: l.id })
                            }
                          >
                            Cancel booking
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      className="btn"
                      onClick={() => {
                        go("tutors", "saved");
                      }}
                    >
                      Saved tutors ({favorites.length}) <ArrowRight />
                    </button>
                  </>
                ) : (
                  <div className="entry-empty">
                    <h2>
                      <Headline>
                        Your <em>dashboard</em>
                      </Headline>
                    </h2>
                    <p>
                      Log in to see your lessons, saved tutors and mock tests.
                    </p>
                    {login}
                  </div>
                )}
              </section>
            )}
          </>
        </motion.main>
      </AnimatePresence>
      <footer className="school-footer">
        <div className="frame footer-grid">
          <div className="footer-brand">
            <button
              className="footer-wordmark"
              aria-label="Return home"
              onClick={() => go("home")}
            >
              <SchoolarLogo tone="dark" size={51} />
            </button>
            <p>
              Learn from peers.
              <br />
              <em>Grow together.</em>
            </p>
          </div>
          <div className="footer-group">
            <h2>Explore</h2>
            <button onClick={() => go("tutors")}>Browse tutors</button>
            <button onClick={() => go("mocks")}>IELTS and SAT mocks</button>
            <button onClick={() => go("teach")}>Teach on Schoolar</button>
          </div>
          <div className="footer-group">
            <h2>My Schoolar</h2>
            {user ? (
              <button onClick={() => go("account")}>My dashboard</button>
            ) : (
              <>
                <button onClick={() => location.assign("/login")}>
                  Sign in
                </button>
                <button onClick={() => location.assign("/register")}>
                  Join Schoolar
                </button>
              </>
            )}
            {page === "home" ? (
              <button onClick={() => scrollToSection("faq")}>
                Student FAQs
              </button>
            ) : (
              <button onClick={() => go("home")}>Homepage</button>
            )}
          </div>
          <button className="footer-top" onClick={() => scrollToSection("top")}>
            <span>
              <ArrowUp size={23} aria-hidden="true" />
            </span>
            Back to top
          </button>
          <small className="footer-credit">
            © Schoolar
            {tutors.some((t) => t.id < 0) && " · Demo profiles and reviews"}
          </small>
        </div>
      </footer>
      <dialog
        className={
          modal === "book"
            ? "river-entry book-window"
            : "river-entry auth-window"
        }
        ref={dialog}
        aria-labelledby={modal && modal !== "book" ? "dialog-title" : undefined}
        aria-label={modal === "book" ? "Book a lesson" : undefined}
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) dismiss();
        }}
      >
        <div className="inside">
          <button className="dismiss" onClick={dismiss} aria-label="Close">
            <X />
          </button>
          {modal === "book" && teacher ? (
            <Booking
              t={teacher}
              book={(start) => {
                const fn = () =>
                  send("book", { id: teacher.id, start }, () => go("account"));
                if (user) fn();
                else auth({ kind: "book", id: teacher.id, start });
              }}
            />
          ) : (
            modal &&
            modal !== "book" && <AuthDialog start={modal} finish={finish} />
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
