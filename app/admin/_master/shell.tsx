"use client";
import { easeOutQuint } from "../../motion";
import { ScrollBrand, useQuiet } from "../../motion-ui";
import SchoolarLogo from "../../brand/SchoolarLogo";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import * as Tooltip from "@radix-ui/react-tooltip";
import { LayoutGroup, motion } from "motion/react";
import { Toaster, toast } from "sonner";
import {
  SquaresFourIcon,
  TrayIcon,
  ShieldCheckIcon,
  UsersIcon,
  IdentificationCardIcon,
  FilesIcon,
  SlidersHorizontalIcon,
  ChartBarIcon,
  GearSixIcon,
  ClockCounterClockwiseIcon,
  SidebarSimpleIcon,
  ListIcon,
  SignOutIcon,
  ArrowUpRightIcon,
  CheckCircleIcon,
  WarningCircleIcon,
  ArrowLeftIcon,
} from "@phosphor-icons/react";
import { loadDashboard, loadAdminApiStatus } from "../../admin-inbox";
import { supabase } from "../../supabase";
import type { Profile } from "../../profile";
import {
  Tabs,
  Drawer,
  fmt,
  date,
  ButtonTip,
  useData,
  words,
  spring,
  type Scope,
} from "./ui";
import { Overview, Audit, Stats, Settings } from "./reports";
import { Admins, Directory, Inbox } from "./people";
import { Tests } from "./tests";
const IELTS = dynamic(() => import("../tests/ielts/panel"));
const SAT = dynamic(() => import("../tests/sat/panel"));
const Upload = dynamic(() => import("../users/import/panel"));
const groups = [
  [
    "Core",
    [
      ["overview", "Overview", SquaresFourIcon],
      ["inbox", "Inbox", TrayIcon],
    ],
  ],
  [
    "People & roles",
    [
      ["admins", "Admins", ShieldCheckIcon],
      ["users", "Users & Tutors", UsersIcon],
      ["testers", "Testers", IdentificationCardIcon],
    ],
  ],
  [
    "Exams",
    [
      ["tests", "Tests", FilesIcon],
      ["control", "Test Control", SlidersHorizontalIcon],
    ],
  ],
  [
    "Platform",
    [
      ["stats", "Stats", ChartBarIcon],
      ["settings", "Settings & API", GearSixIcon],
      ["audit", "Audit Logs", ClockCounterClockwiseIcon],
    ],
  ],
] as const;
function subscribe(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}
function relative(s: string, now: number) {
  const minutes = Math.floor((now - Date.parse(s)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return date(s, false);
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? minutes + "m ago"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h ago"
        : Math.floor(minutes / 1440) + "d ago";
}
export default function Master({ profile }: { profile: Profile }) {
  const path = usePathname();
  const params = useSearchParams();
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => "",
  );
  const alias =
    path === "/admin/users" && params.get("tab") === "testers"
      ? "testers"
      : path.split("/").at(-1);
  const [section, query] = hash ? hash.split("?") : [alias, ""];
  const current =
    section === "import"
      ? "testers"
      : section === "ielts" || section === "sat"
        ? "tests"
        : section;
  const id = (hash ? new URLSearchParams(query) : params).get("id") || "";
  const [scope, setScope] = useState<Scope>("All");
  const [collapsed, collapse] = useState(false);
  const [menu, show] = useState(false);
  const [now, clock] = useState(() => Date.now());
  const reduced = useQuiet();
  const dashboard = useData(loadDashboard, "", 60000);
  const api = useData(loadAdminApiStatus, "", 120000);
  const d = dashboard.data;
  const counts: Record<string, number | null | undefined> = {
    inbox: d?.pending_inbox,
    users: d?.users,
    testers: d?.testers,
  };
  const active = groups.some(([, items]) =>
    items.some(([key]) => key === current),
  )
    ? current
    : "overview";
  useEffect(() => {
    const wide = matchMedia("(min-width:1000px)");
    const reset = () => show(false);
    wide.addEventListener("change", reset);
    return () => wide.removeEventListener("change", reset);
  }, []);
  const refresh = () => {
    dashboard.reload();
    api.reload();
  };
  useEffect(() => {
    show(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [section, id]);
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const healthy =
    api.data?.clickConfigured && api.data.supabaseServiceConfigured;
  const status = api.error
    ? "Status unavailable"
    : !api.data
      ? "Checking API…"
      : healthy
        ? "API configured"
        : "Setup incomplete";
  function rail(compact: boolean, mobile = false) {
    return (
      <LayoutGroup id={mobile ? "phone" : "wide"}>
        <div className={"master-rail" + (compact ? " compact" : "")}>
          {!mobile && (
            <div className="rail-brand">
              <a href="/" className="wordmark">
                <SchoolarLogo
                  tone="light"
                  size={compact ? 32 : 36}
                  variant={compact ? "mark" : "lockup"}
                />
                {!compact && <small>Master Admin</small>}
              </a>
              <ButtonTip
                title={compact ? "Expand sidebar" : "Collapse sidebar"}
              >
                <button
                  aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
                  className="icon"
                  onClick={() => collapse(!collapsed)}
                >
                  <SidebarSimpleIcon weight="fill" />
                </button>
              </ButtonTip>
            </div>
          )}
          {!compact && (
            <Tabs
              items={["All", "Tutoring", "Testing"] as const}
              label="Ecosystem"
              value={scope}
              change={setScope}
            />
          )}
          <nav aria-label="Admin">
            {groups.map(([name, items]) => (
              <div className="nav-set" key={name}>
                {!compact && <div className="nav-heading">{name}</div>}
                {items.map(([key, text, Icon]) => {
                  const relevant =
                    scope === "Testing"
                      ? ["testers", "tests", "control", "stats"].includes(key)
                      : scope === "Tutoring" &&
                        ["users", "inbox", "stats"].includes(key);
                  const a = (
                    <a
                      href={"#" + key}
                      key={key}
                      aria-label={text}
                      aria-current={active === key ? "page" : undefined}
                      className={relevant ? "relevant" : ""}
                      onClick={() => show(false)}
                    >
                      {active === key && (
                        <motion.span
                          className="highlight"
                          layoutId="current"
                          transition={reduced ? { duration: 0 } : spring}
                        />
                      )}
                      <Icon size={19} weight="fill" />
                      {!compact && (
                        <>
                          <span>{text}</span>
                          {counts[key] != null && (
                            <small
                              className={
                                key === "inbox" && counts[key] ? "pending" : ""
                              }
                            >
                              {fmt(counts[key])}
                            </small>
                          )}
                        </>
                      )}
                    </a>
                  );
                  return compact ? (
                    <ButtonTip key={key} title={text}>
                      {a}
                    </ButtonTip>
                  ) : (
                    a
                  );
                })}
              </div>
            ))}
          </nav>
          {!compact && (
            <div className="system">
              <a href="#settings" onClick={() => show(false)}>
                {healthy ? (
                  <CheckCircleIcon
                    size={17}
                    weight="fill"
                    className="positive"
                  />
                ) : (
                  <WarningCircleIcon size={17} weight="fill" />
                )}
                {status}
                <ArrowUpRightIcon weight="bold" />
              </a>
              {d?.audit.slice(0, 2).map((a) => (
                <a href="#audit" key={a.id} onClick={() => show(false)}>
                  <span>{words(a.action)}</span>
                  <time title={date(a.created_at)}>
                    {relative(a.created_at, now)}
                  </time>
                </a>
              ))}
            </div>
          )}
          <div className="session">
            {!compact && (
              <a href="/">
                <ArrowUpRightIcon weight="bold" />
                Visit homepage
              </a>
            )}
            <ButtonTip title="Log out">
              <button
                className="icon"
                aria-label="Log out"
                onClick={async () => {
                  const { error } = await supabase().auth.signOut({
                    scope: "local",
                  });
                  if (error) toast.error(error.message);
                  else location.replace("/login");
                }}
              >
                <SignOutIcon weight="bold" />
              </button>
            </ButtonTip>
          </div>
        </div>
      </LayoutGroup>
    );
  }
  function view() {
    const common = { scope, summary: d, error: dashboard.error, refresh };
    switch (section) {
      case "admins":
        return <Admins self={profile.id} refresh={refresh} />;
      case "inbox":
        return <Inbox scope={scope} refresh={refresh} />;
      case "users":
      case "testers":
        return <Directory testers={section === "testers"} refresh={refresh} />;
      case "audit":
        return <Audit />;
      case "tests":
      case "control":
        return (
          <Tests
            initial={id}
            control={section === "control"}
            refresh={refresh}
          />
        );
      case "stats":
        return <Stats {...common} />;
      case "settings":
        return (
          <Settings status={api.data} error={api.error} refresh={refresh} />
        );
      case "import":
      case "ielts":
      case "sat": {
        const Panel =
          section === "import" ? Upload : section === "ielts" ? IELTS : SAT;
        return (
          <div className="editor">
            <a className="action" href={"#" + active}>
              <ArrowLeftIcon />
              Back to {active}
            </a>
            <Panel
              profile={profile}
              masterId={id}
              onSaved={(message) => {
                toast.success(message);
                refresh();
              }}
            />
          </div>
        );
      }
      default:
        return <Overview {...common} />;
    }
  }
  return (
    <>
      <Tooltip.Provider delayDuration={350}>
        <div className={"mr console" + (collapsed ? " collapsed" : "")}>
          <aside className="desktop-rail">{rail(collapsed)}</aside>
          <div className="phone">
            <a href="/" className="wordmark">
              <ScrollBrand size={36} />
            </a>
            <button
              className="icon"
              aria-label="Open menu"
              onClick={() => show(true)}
            >
              <ListIcon weight="bold" />
            </button>
          </div>
          <Drawer
            title="Master Admin"
            visible={menu}
            rail
            close={() => show(false)}
          >
            {rail(false, true)}
          </Drawer>
          <motion.div
            className="desk"
            key={section + id}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.18, ease: easeOutQuint }}
          >
            {["import", "ielts", "sat"].includes(section || "") ? (
              view()
            ) : (
              <main>{view()}</main>
            )}
          </motion.div>
        </div>
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{ className: "master-toast" }}
        />
      </Tooltip.Provider>
    </>
  );
}
