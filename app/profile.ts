import { supabase } from "./supabase";

export type Role = "user" | "tester" | "tutor" | "master_admin" | "padmin" | "tadmin";
export type AdminRole = "master_admin" | "padmin" | "tadmin";
export type AdminSection =
  | "dashboard"
  | "admins"
  | "inbox"
  | "users"
  | "testers"
  | "tests"
  | "control"
  | "stats"
  | "settings"
  | "audit";
export type TutorStatus = "unconfirmed" | "confirmed";
export type SignupRole = "user" | "tutor";

export type Profile = {
  id: string;
  role: Role;
  tutor_status: TutorStatus | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  contact_details: Record<string, unknown>;
  subjects: string[];
  is_banned: boolean;
  onboarding_completed: boolean;
};

export type RouteTarget =
  | { kind: "login" }
  | { kind: "onboarding"; role: SignupRole; href: "/onboarding/student" | "/onboarding/tutor" }
  | { kind: "student"; href: "/student" }
  | { kind: "tester"; href: "/tester" }
  | { kind: "tutor-inbox"; href: "/tutor/inbox" }
  | { kind: "tutor"; href: "/tutor" }
  | { kind: "admin"; href: "/admin" };

const roleKey = "schoolar:signup-role";

export function rememberSignupRole(role: SignupRole) {
  sessionStorage.setItem(roleKey, role);
}

export function readSignupRole(): SignupRole | null {
  const value = sessionStorage.getItem(roleKey);
  return value === "user" || value === "tutor" ? value : null;
}

export function clearSignupRole() {
  sessionStorage.removeItem(roleKey);
}

export function routeForProfile(profile: Profile | null): RouteTarget {
  if (!profile) return { kind: "login" };
  if (profile.role === "tester") return { kind: "tester", href: "/tester" };
  if (!profile.onboarding_completed) {
    return profile.role === "tutor"
      ? { kind: "onboarding", role: "tutor", href: "/onboarding/tutor" }
      : { kind: "onboarding", role: "user", href: "/onboarding/student" };
  }
  if (profile.role === "master_admin" || profile.role === "padmin" || profile.role === "tadmin")
    return { kind: "admin", href: "/admin" };
  if (profile.role === "tutor") {
    return profile.tutor_status === "confirmed"
      ? { kind: "tutor", href: "/tutor" }
      : { kind: "tutor-inbox", href: "/tutor/inbox" };
  }
  return { kind: "student", href: "/student" };
}

export async function currentSessionUser() {
  const { data, error } = await supabase().auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export async function loadProfile(userId: string) {
  const { data, error } = await supabase()
    .from("profiles")
    .select(
      "id, role, tutor_status, full_name, avatar_url, bio, contact_details, subjects, is_banned, onboarding_completed",
    )
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data as Profile | null) ?? null;
}

export async function ensureProfile(userId: string, requested?: SignupRole | null) {
  const existing = await loadProfile(userId);
  if (existing) return existing;
  const role = requested ?? readSignupRole() ?? "user";
  const row = {
    id: userId,
    role,
    tutor_status: role === "tutor" ? "unconfirmed" : null,
    onboarding_completed: false,
    is_banned: false,
  };
  const { error } = await supabase().from("profiles").insert(row);
  if (error) throw error;
  if (role === "tutor") {
    const created = await supabase()
      .from("tutor_profiles")
      .insert({ user_id: userId, published: false });
    if (created.error) throw created.error;
  }
  clearSignupRole();
  return (await loadProfile(userId))!;
}

export async function loadSessionProfile() {
  const user = await currentSessionUser();
  if (!user) return { user: null, profile: null };
  const profile = await ensureProfile(user.id);
  return { user, profile };
}

export function isAdminRole(role: Role): role is AdminRole {
  return role === "master_admin" || role === "padmin" || role === "tadmin";
}

export function adminRoleLabel(role: AdminRole) {
  if (role === "master_admin") return "Master Admin";
  if (role === "padmin") return "Platform Admin";
  return "Test Admin";
}

export function canAccessAdminSection(role: Role, section: AdminSection) {
  if (role === "master_admin") return true;
  if (role === "padmin")
    return section === "dashboard" || section === "inbox" || section === "users" || section === "settings";
  if (role === "tadmin")
    return (
      section === "dashboard" ||
      section === "testers" ||
      section === "tests" ||
      section === "control" ||
      section === "stats"
    );
  return false;
}

export function cooldownState(
  lastSubmittedAt: string | null,
  hours: number,
  now = Date.now(),
) {
  if (!lastSubmittedAt) return { blocked: false, remainingMs: 0 };
  const unlock = new Date(lastSubmittedAt).getTime() + hours * 3600000;
  const remainingMs = Math.max(0, unlock - now);
  return { blocked: remainingMs > 0, remainingMs };
}

export async function loadCooldownHours() {
  const { data, error } = await supabase()
    .from("app_settings")
    .select("value")
    .eq("key", "tutor_reapply_cooldown_hours")
    .maybeSingle();
  if (error) throw error;
  const raw = data?.value;
  const hours = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(hours) && hours > 0 ? hours : 24;
}
