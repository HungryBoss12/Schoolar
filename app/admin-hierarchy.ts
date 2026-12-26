import { supabase } from "./supabase";

export type AdminAccount = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "padmin" | "tadmin";
  is_banned: boolean;
  last_sign_in_at: string | null;
  created_at: string;
};

export type AuditRow = {
  id: string;
  action: string;
  admin_id: string;
  target_user_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

function rpcError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hierarchyErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

export async function listAdmins() {
  const { data, error } = await supabase().rpc("admin_list_admins");
  rpcError(error);
  return Array.isArray(data) ? (data as AdminAccount[]) : [];
}

export async function promoteAdmin(userId: string, role: "padmin" | "tadmin") {
  const { error } = await supabase().rpc("admin_promote_admin", {
    p_user_id: userId,
    p_role: role,
  });
  rpcError(error);
}

export async function switchAdmin(userId: string, role: "padmin" | "tadmin") {
  const { error } = await supabase().rpc("admin_switch_admin", {
    p_user_id: userId,
    p_role: role,
  });
  rpcError(error);
}

export async function setAdminBan(userId: string, banned: boolean, reason: string) {
  const { error } = await supabase().rpc("admin_set_admin_ban", {
    p_user_id: userId,
    p_is_banned: banned,
    p_reason: reason,
  });
  rpcError(error);
}

export async function revokeAdmin(userId: string) {
  const { error } = await supabase().rpc("admin_revoke_admin", { p_user_id: userId });
  rpcError(error);
}

export async function listAuditLogs() {
  const { data, error } = await supabase().rpc("admin_list_audit");
  rpcError(error);
  return Array.isArray(data) ? (data as AuditRow[]) : [];
}

export async function createAdminAccount(input: {
  full_name: string;
  email: string;
  password: string;
  role: "padmin" | "tadmin";
}) {
  const session = await supabase().auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("Sign in as the master admin.");
  const response = await fetch("/api/admin/create-admin", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === "string" ? data.error : "Could not create admin.";
    throw new Error(message);
  }
  if (!isRecord(data) || typeof data.password !== "string")
    throw new Error("Create admin returned an unexpected response.");
  return data as { id: string; email: string; role: string; password: string };
}
