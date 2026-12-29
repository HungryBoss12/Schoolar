"use client";
import { motion } from "motion/react";
import { springSnappy } from "./motion";
import { ScrollBrand, useQuiet } from "./motion-ui";
import { Selection } from "./metal";
import SchoolarLogo from "./brand/SchoolarLogo";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  FileClock,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  MessagesSquare,
  MonitorPlay,
  ScanLine,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { adminRoleLabel, isAdminRole, type Profile } from "./profile";
import { supabase } from "./supabase";
import { Avatar } from "./river-ui";

type Item = [string, string, LucideIcon];
function links(profile: Profile): Item[] {
  const { role } = profile;
  if (role === "user")
    return [
      ["/student", "Dashboard", LayoutDashboard],
      ["/student/tutors", "Tutors", BookOpen],
      ["/student/schedules", "Schedules", CalendarDays],
      ["/student/chat", "Chat", MessagesSquare],
      ["/student/profile", "Profile", UserRound],
    ];
  if (role === "tester")
    return [
      ["/tester", "Dashboard", LayoutDashboard],
      ["/tester/enter", "Enter code", ScanLine],
      ["/tester/profile", "Profile", UserRound],
    ];
  if (role === "tutor")
    return profile.tutor_status === "confirmed"
      ? [
          ["/tutor", "Dashboard", LayoutDashboard],
          ["/tutor/schedule", "Schedule", CalendarDays],
          ["/tutor/chats", "Chats", MessagesSquare],
          ["/tutor/profile", "Profile", UserRound],
        ]
      : [["/tutor/inbox", "Review status", Inbox]];
  const items: Item[] = [["/admin", "Dashboard", LayoutDashboard]];
  if (role === "master_admin")
    items.push(["/admin/admins", "Admins", ShieldCheck]);
  if (role !== "tadmin")
    items.push(
      ["/admin/inbox", "Inbox", Inbox],
      ["/admin/users", "Users & Tutors", Users],
    );
  if (role !== "padmin")
    items.push(
      ["/admin/users?tab=testers", "Testers", GraduationCap],
      ["/admin/tests", "Tests", ClipboardList],
      ["/admin/control", "Test control", MonitorPlay],
      ["/admin/stats", "Stats", ChartNoAxesCombined],
    );
  if (role !== "tadmin")
    items.push([
      "/admin/settings",
      role === "padmin" ? "Cooldown setting" : "Settings / API",
      Settings2,
    ]);
  if (role === "master_admin")
    items.push(["/admin/audit", "Audit logs", FileClock]);
  return items;
}

export const SetIdentity = createContext<(profile: Profile) => void>(() => {});
const BadgeContext = createContext<
  (badge: { href: string; count: number } | null) => void
>(() => {});
// Counts belong to the view that loaded them. Don't reuse them after navigation.
export function useRailBadge(href: string, count: number | undefined | null) {
  const update = useContext(BadgeContext);
  useEffect(() => {
    if (!count) return;
    update({ href, count });
    return () => update(null);
  }, [href, count, update]);
}
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className="river-brand" href="/">
      <SchoolarLogo
        tone="light"
        variant={compact ? "mark" : "lockup"}
        size={compact ? 34 : 38}
      />
    </Link>
  );
}
function Rail({
  profile,
  compact,
  toggle,
  close,
  badge,
}: {
  profile: Profile;
  compact: boolean;
  toggle: () => void;
  close: () => void;
  badge: { href: string; count: number } | null;
}) {
  const path = usePathname();
  const query = useSearchParams();
  const items = links(profile);
  const active =
    path === "/admin/users" &&
    (profile.role === "tadmin" ||
      (profile.role === "master_admin" && query.get("tab") === "testers"))
      ? path + "?tab=testers"
      : path;
  const aliases: Record<string, string> = {
    "/student/tutor": "/student/tutors",
    "/student/pay": "/student/schedules",
    "/tester/results": "/tester/profile",
    "/admin/users/import": "/admin/users?tab=testers",
  };
  const index = items.findIndex(
    ([href]) =>
      href === (aliases[active] ?? active) ||
      (href !== "/admin/users" &&
        href.split("/").length > 2 &&
        active.startsWith(href + "/")),
  );
  const label = isAdminRole(profile.role)
    ? adminRoleLabel(profile.role)
    : profile.role === "user"
      ? "Student"
      : profile.role === "tester"
        ? "Tester"
        : profile.tutor_status === "confirmed"
          ? "Tutor"
          : "Tutor applicant";
  const [error, setError] = useState(false);
  async function logout() {
    const { error } = await supabase().auth.signOut({ scope: "local" });
    if (error) setError(true);
    else location.replace("/login");
  }
  return (
    <>
      <div className="rail-head">
        <Brand compact={compact} />
        <button
          className="rail-toggle"
          onClick={toggle}
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
        >
          {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        <button
          className="rail-dismiss"
          onClick={close}
          aria-label="Close menu"
        >
          <X />
        </button>
      </div>
      <div className="identity">
        <Avatar
          own
          name={profile.full_name || label}
          src={profile.avatar_url}
        />
        <div>
          <strong>{profile.full_name || "My account"}</strong>
          <small>{label}</small>
        </div>
      </div>
      <div className="rail-scroll">
        <nav aria-label={label} className="rail-links">
          {items.map(([href, name, Icon], i) => (
            <Link
              href={href}
              aria-label={compact ? name : undefined}
              title={compact ? name : undefined}
              key={href}
              aria-current={i === index ? "page" : undefined}
              onNavigate={() => {
                close();
                if (
                  active !== href &&
                  !matchMedia("(prefers-reduced-motion: reduce)").matches
                ) {
                  const view = document.querySelector(
                    ".workspace main:not([hidden])",
                  );
                  view?.animate(
                    [
                      { opacity: 1, transform: "none" },
                      { opacity: 0.18, transform: "translateX(-8px)" },
                    ],
                    { duration: 160, easing: "cubic-bezier(.22,1,.36,1)" },
                  );
                }
              }}
            >
              {i === index && <Selection id="workspace-link" />}
              <Icon size={19} />
              <span>{name}</span>
              {badge?.href === href ? (
                <small aria-hidden>
                  {badge.count > 99 ? "99+" : badge.count}
                </small>
              ) : (
                <i aria-hidden />
              )}
            </Link>
          ))}
        </nav>
      </div>
      <div className="rail-foot">
        <Link href="/" aria-label="Visit homepage" title="Visit homepage">
          {!compact && "Visit homepage"} <ArrowUpRight size={17} />
        </Link>
        <button onClick={logout} aria-label="Log out" title="Log out">
          <LogOut size={17} /> {!compact && "Log out"}
        </button>
        {error && <p role="alert">Could not log out. Try again.</p>}
      </div>
    </>
  );
}

// Layout persists between routes. Only RoleGate can publish a verified identity.
export default function Workspace({ children }: { children: ReactNode }) {
  const [badge, setBadge] = useState<{ href: string; count: number } | null>(
    null,
  );
  const [profile, setProfile] = useState<Profile | null>(null);
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const [collapsed, collapse] = useState(false);
  const [desktop, setDesktop] = useState(true);
  const [open, setOpen] = useState(false);
  const quiet = useQuiet();
  const exam = path === "/tester/exam";
  useEffect(() => {
    const media = matchMedia("(min-width: 768px)");
    function reset() {
      setDesktop(media.matches);
      setOpen(false);
      drawer.current?.close();
    }
    reset();
    media.addEventListener("change", reset);
    return () => media.removeEventListener("change", reset);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    if (!open && drawer.current?.open) {
      const timer = setTimeout(() => drawer.current?.close(), 500);
      return () => clearTimeout(timer);
    }
  }, [open]);
  function close() {
    setOpen(false);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      drawer.current?.close();
  }
  const rail = profile ? (
    <Suspense>
      <Rail
        compact={desktop && collapsed}
        toggle={() => collapse((v) => !v)}
        badge={badge}
        profile={profile}
        close={close}
      />
    </Suspense>
  ) : (
    <div className="skeleton" aria-hidden />
  );
  return (
    <SetIdentity.Provider value={setProfile}>
      <BadgeContext.Provider value={setBadge}>
        <div
          className={exam ? "exam-area" : "workspace"}
          data-compact={desktop && collapsed}
        >
          {!exam && (
            <>
              <aside className="rail">{desktop && rail}</aside>
              <div className="mobile-bar">
                <Link className="river-brand" href="/">
                  <ScrollBrand />
                </Link>
                <button
                  aria-label="Open menu"
                  aria-expanded={open}
                  onClick={() => {
                    drawer.current?.showModal();
                    setOpen(true);
                  }}
                >
                  <Menu />
                </button>
              </div>
              <motion.dialog
                initial={false}
                animate={{ x: open ? "0%" : "-100%" }}
                transition={quiet ? { duration: 0 } : springSnappy}
                onAnimationComplete={() => {
                  if (!open) drawer.current?.close();
                }}
                ref={drawer}
                aria-label="Workspace menu"
                data-open={open}
                className="rail drawer"
                onCancel={(e) => {
                  e.preventDefault();
                  close();
                }}
                onClick={(e) => {
                  if (
                    e.target === e.currentTarget &&
                    e.clientX > e.currentTarget.clientWidth
                  )
                    close();
                }}
              >
                {!desktop && rail}
              </motion.dialog>
            </>
          )}
          {children}
        </div>
      </BadgeContext.Provider>
    </SetIdentity.Provider>
  );
}
