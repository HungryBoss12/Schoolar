"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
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
import { googleLogin } from "./google";
import Landing, { Subjects } from "./landing";
import Hero, { Marks } from "./hero";
import Exams from "./exams";

const navigation = {
  home: "Home",
  tutors: "Find tutors",
  mocks: "IELTS mock tests",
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

function Logo() {
  return (
    <span className="logo">
      <svg width="43" height="40" viewBox="0 0 48 42" fill="currentColor">
        <path d="M1 12 24 2l23 10-23 10zM10 19l14 6 14-6v11q-14-4-14 8-1-11-14-8z" />
        <path d="M4 15v11" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="4" cy="28" r="2.6" />
      </svg>
      Schoolar
    </span>
  );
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
            {mock ? "IELTS " : "Find a "}
            <em>
              <span>
                {mock ? "mock tests" : "tutor"}
                <svg aria-hidden="true" viewBox="0 0 300 24">
                  <path d="M2 19Q100 -7 294 9Q302 11 294 13Q141 5 4 23Z" />
                </svg>
              </span>
            </em>
          </h1>
          {!compact && (
            <p>
              {mock
                ? "Check your seat and take all four sections at school. Your invigilator runs the session."
                : "Choose a certified student tutor and book an hour that works for you."}
            </p>
          )}
          {children}
        </div>
        {!compact && (
          <div className="banner-art" aria-hidden="true">
            <img src={mock ? "/study-3.webp" : "/study-0.webp"} alt="" />
            <Marks />
            <span className="photo-note">
              <Icon size={22} />
              {mock ? "In-person mock" : "Reviewed certificates"}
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
  return (
    <>
      <div className="row">
        {t.photo && <img className="avatar" src={t.photo} alt="" />}
        <div>
          <h2>{t.name}</h2>
          {t.subject} · {t.certificate}
        </div>
      </div>
      <p>{t.bio}</p>
      <label>
        Choose a time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
        <select value={start} onChange={(e) => pick(+e.target.value)}>
          <option value={0}>
            {!busy
              ? "Loading…"
              : slots.length
                ? "Upcoming availability"
                : "No openings in the next 14 days"}
          </option>
          {busy &&
            slots.map((s) => (
              <option key={s} value={s}>
                {date(s)}
              </option>
            ))}
        </select>
      </label>
      <h3>1 hour · ${t.rate}</h3>
      <p>
        {t.id < 0
          ? "This is a demo tutor. Your reservation will be saved for testing only."
          : "Your email will be shared with the tutor. Arrange the lesson location and payment directly."}
      </p>
      <button
        className="btn dark"
        disabled={!start}
        onClick={() => book(start)}
      >
        Confirm booking <ArrowRight />
      </button>
    </>
  );
}
export default function Schoolar({ initial }: { initial: State }) {
  const [state, set] = useState(initial),
    [page, change] = useState<Page>("home"),
    [menu, toggle] = useState(false);
  const [modal, show] = useState<
      "signup" | "login" | "book" | "forgot" | "reset" | ""
    >(""),
    [teacher, select] = useState<Tutor | null>(null);
  const [query, search] = useState(""),
    [subject, filter] = useState(""),
    [saved, only] = useState(false),
    [sort, order] = useState("Featured");
  const [error, warn] = useState(""),
    [loading, wait] = useState(false);
  const recovery = useRef("");
  const [notice, inform] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    resume = useRef<((s: State) => void) | null>(null);
  const { user, tutors, favorites, lessons, applications } = state;
  useEffect(() => {
    if (initial.serverTime === 0)
      loadState()
        .then(set)
        .catch(() => warn("Could not load your account. Refresh to retry."));
  }, [initial]);
  const application = applications.find((a) => a.id === user?.id);
  function close() {
    inform("");
    recovery.current = "";
    show("");
    warn("");
    resume.current = null;
  }
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    function check() {
      const hash = location.hash.slice(1);
      change(Object.hasOwn(navigation, hash) ? (hash as Page) : "home");
      close();
      toggle(false);
      window.scrollTo(0, 0);
    }
    check();
    const hash = new URLSearchParams(location.hash.slice(1));
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    const verifier = sessionStorage.getItem("schoolar-verifier");
    if (
      code ||
      hash.has("access_token") ||
      hash.has("error") ||
      params.has("error")
    ) {
      history.replaceState(null, "", location.pathname);
      show("login");
      if (code && verifier) {
        sessionStorage.removeItem("schoolar-verifier");
        send("google", { code, verifier }, () => go("account"));
      } else if (
        hash.has("access_token") &&
        ["recovery", "magiclink"].includes(hash.get("type") || "")
      ) {
        recovery.current = hash.get("access_token")!;
        show("reset");
      } else if (hash.get("type") === "signup" && hash.has("access_token"))
        inform("Email confirmed. Log in to continue.");
      else warn("The link expired or sign-in was canceled. Please try again.");
    }
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  function go(p: Page) {
    close();
    toggle(false);
    change(p);
    location.hash = p;
    window.scrollTo(0, 0);
    if (p === "tutors") {
      search("");
      filter("");
      only(false);
    }
  }
  function auth(fn?: (s: State) => void, mode: "signup" | "login" = "login") {
    toggle(false);
    warn("");
    resume.current = fn || null;
    show(mode);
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
      inform("");
      if (action === "reset") form.set("access_token", recovery.current);
      const r = await act(form);
      if ("notice" in r && typeof r.notice === "string") {
        inform(r.notice);
        return;
      }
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
  function submit(action: string, done?: (s: State) => void) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      send(action, new FormData(e.currentTarget), done);
    };
  }
  function cards(list: Tutor[]) {
    return (
      <div className="cards">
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
                            fill="var(--gold)"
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
                onClick={() => (user ? save(state) : auth(save))}
              >
                <Heart size={19} fill={liked ? "currentColor" : "none"} />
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
          "top " + (page === "home" ? "landing" : directory ? "directory" : "")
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
            <Logo />
          </button>
          <nav aria-label="Main navigation" className={menu ? "open" : ""}>
            {(["home", "tutors", "mocks", "teach"] as Page[]).map((k) => (
              <button
                key={k}
                aria-current={page === k ? "page" : undefined}
                onClick={() => go(k)}
              >
                {navigation[k]}
              </button>
            ))}
          </nav>
          <div className="row actions">
            {user ? (
              <button className="btn mint" onClick={() => go("account")}>
                <UserRound size={17} />
                Dashboard
              </button>
            ) : (
              <>
                <button onClick={() => auth()}>Log in</button>
                <button
                  className="btn mint"
                  onClick={() => auth(undefined, "signup")}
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
      </div>
      <main className={"frame " + page} key={page} tabIndex={-1}>
        {error && !modal && (
          <button className="alert" onClick={() => warn("")}>
            {error} ×
          </button>
        )}
        {page === "home" && <Landing tutors={tutors} go={go} cards={cards} />}
        {directory && state.serverTime === 0 && !error && (
          <div className="directory-loading" role="status">
            {page === "tutors" ? "Loading tutors…" : "Loading exam details…"}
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
                  onChange={(e) => order(e.target.value)}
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
                <small>{visible.length}</small>
              </h2>
              {(saved || query || subject || sort !== "Featured") && (
                <button
                  onClick={() => {
                    search("");
                    filter("");
                    only(false);
                    order("Featured");
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>
            {visible.length ? (
              cards(visible)
            ) : (
              <p>
                {saved
                  ? "No saved tutors match. Use the heart to save a tutor."
                  : "No tutors found. Try another subject."}
              </p>
            )}
          </>
        )}
        {page === "mocks" && state.serverTime !== 0 && (
          <Exams
            state={state}
            refresh={() => loadState().then(set)}
            send={send}
            login={login}
            loading={loading}
          />
        )}
        {page === "teach" && (
          <section>
            <h2>Become a tutor</h2>
            <p>
              Set your hourly rate and teach other students. School staff review
              your certificate before publishing your profile.
            </p>
            {!user ? (
              login
            ) : application && application.status !== "declined" ? (
              <h3>Application {application.status}</h3>
            ) : (
              <form onSubmit={submit("apply", () => go("account"))}>
                <label>
                  Subject
                  <input
                    required
                    name="subject"
                    maxLength={50}
                    placeholder="e.g. Mathematics"
                  />
                </label>
                <label>
                  Certificate and result
                  <input
                    required
                    name="certificate"
                    maxLength={100}
                    placeholder="e.g. SAT Math 800"
                  />
                </label>
                <label>
                  Certificate verification link
                  <input
                    required
                    name="link"
                    type="url"
                    placeholder="https://…"
                  />
                </label>
                <label>
                  About your lessons
                  <textarea required name="bio" maxLength={500} />
                </label>
                <label>
                  Hourly rate (USD)
                  <input name="rate" required type="number" min="1" max="500" />
                </label>
                <fieldset>
                  <legend>Daily availability · UTC</legend>
                  {Array.from({ length: 24 }, (_, i) => (
                    <label key={i}>
                      <input name="hours" type="checkbox" value={i} />
                      {i}:00
                    </label>
                  ))}
                </fieldset>
                <button className="btn dark" disabled={loading}>
                  Submit for review
                </button>
              </form>
            )}
          </section>
        )}
        {page === "account" && (
          <section>
            {user ? (
              <>
                <div className="between">
                  <h2>{user.name}</h2>
                  <button onClick={() => send("logout", {}, () => go("home"))}>
                    Log out
                  </button>
                </div>
                <p>{user.email}</p>
                <button className="btn dark" onClick={() => go("mocks")}>
                  <CalendarDays size={18} />
                  {user.admin ? "Manage IELTS mocks" : "My IELTS mocks"}
                </button>
                {applications.map((a) => (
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
                    {a.status === "declined" && (
                      <button onClick={() => go("teach")}>Reapply</button>
                    )}
                  </div>
                ))}
                <h3>My lessons</h3>
                {!lessons.length && (
                  <p>Your booked lessons will appear here.</p>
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
                    go("tutors");
                    only(true);
                  }}
                >
                  Saved tutors ({favorites.length}) <ArrowRight />
                </button>
              </>
            ) : (
              login
            )}
          </section>
        )}
      </main>
      <footer className="school-footer">
        <div className="riverside">
          <picture>
            <source
              media="(max-width: 600px)"
              srcSet="/riverside-mobile.webp"
            />
            <img
              src="/riverside.webp"
              width="2172"
              height="724"
              alt=""
              loading="lazy"
            />
          </picture>
          <button
            className="footer-wordmark"
            aria-label="Return home"
            onClick={() => go("home")}
          >
            Schoolar
          </button>
          <svg
            className="footer-stars"
            aria-hidden="true"
            viewBox="0 0 56 64"
            fill="currentColor"
          >
            <path d="M19 15Q20 37 38 39Q20 41 19 63Q17 41 0 39Q17 37 19 15" />
            <path d="M44 0Q45 13 56 14Q45 15 44 28Q43 15 32 14Q43 13 44 0" />
          </svg>
        </div>
        <div className="frame footer-grid">
          <p className="footer-motto">
            Learn from peers.
            <br />
            <em>Grow together.</em>
          </p>
          <div className="footer-group">
            <h2>Explore</h2>
            <button onClick={() => go("tutors")}>Browse tutors</button>
            <button onClick={() => go("mocks")}>School mocks</button>
            <button onClick={() => go("teach")}>Teach on Schoolar</button>
          </div>
          <div className="footer-group">
            <h2>My Schoolar</h2>
            {user ? (
              <button onClick={() => go("account")}>My dashboard</button>
            ) : (
              <>
                <button onClick={() => auth()}>Sign in</button>
                <button onClick={() => auth(undefined, "signup")}>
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
        ref={dialog}
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div className="inside">
          <button className="dismiss" onClick={close} aria-label="Close">
            <X />
          </button>
          {modal === "book" && teacher ? (
            <Booking
              t={teacher}
              book={(start) => {
                const fn = () =>
                  send("book", { id: teacher.id, start }, () => go("account"));
                if (user) fn();
                else auth(fn);
              }}
            />
          ) : (
            modal && (
              <form
                key={modal}
                onSubmit={submit(modal, (s) => {
                  const next = resume.current;
                  close();
                  next?.(s);
                })}
              >
                <h2>
                  {modal === "forgot"
                    ? "Forgot password?"
                    : modal === "reset"
                      ? "Choose a new password"
                      : modal === "signup"
                        ? "Sign up"
                        : "Log in"}
                </h2>
                {notice && <p role="status">{notice}</p>}
                {modal === "signup" && (
                  <label>
                    Full name
                    <input name="name" required maxLength={60} />
                  </label>
                )}
                {modal !== "reset" && (
                  <label>
                    Email
                    <input type="email" required name="email" />
                  </label>
                )}
                {modal !== "forgot" && (
                  <label>
                    Password
                    <input
                      required
                      type="password"
                      name="password"
                      placeholder="At least 8 characters"
                      minLength={8}
                    />
                  </label>
                )}
                <button disabled={loading} className="btn dark">
                  {modal === "forgot"
                    ? "Send reset link"
                    : modal === "reset"
                      ? "Update password"
                      : modal === "signup"
                        ? "Create account"
                        : "Log in"}{" "}
                  <ArrowRight size={18} />
                </button>
                {modal === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      inform("");
                      warn("");
                      show("forgot");
                    }}
                  >
                    Forgot password?
                  </button>
                )}
                {(modal === "login" || modal === "signup") && (
                  <>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={(e) => {
                        const form = e.currentTarget.form!;
                        const input = form.elements.namedItem(
                          "email",
                        ) as HTMLInputElement;
                        if (input.reportValidity())
                          send("resend", { email: input.value });
                      }}
                    >
                      Resend verification email
                    </button>
                    <button
                      className="btn"
                      type="button"
                      onClick={async () => {
                        try {
                          if (!(await googleLogin()))
                            warn(
                              "Google sign-in is currently unavailable. Use your email to continue.",
                            );
                        } catch {
                          warn(
                            "Unable to connect to Google. Please try again.",
                          );
                        }
                      }}
                    >
                      Continue with Google
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    warn("");
                    inform("");
                    show(modal === "login" ? "signup" : "login");
                  }}
                >
                  {modal !== "login"
                    ? "Back to login"
                    : "New to Schoolar? Sign up"}
                </button>
              </form>
            )
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
