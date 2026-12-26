import { readSheet } from "read-excel-file/browser";
import { supabase } from "./supabase";
import type { Role, TutorStatus } from "./profile";

export type AdminUserRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  tutor_status: TutorStatus | null;
  is_banned: boolean;
  created_at: string;
};

export type ProfileSnapshot = {
  id: string;
  email: string | null;
  role: Role;
  tutor_status: TutorStatus | null;
  is_banned: boolean;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  contact_details: Record<string, unknown>;
  subjects: string[];
  booking_count: number;
  attempt_count: number;
};

export type ImportRow = {
  full_name: string;
  email: string;
  password: string;
};

export type ImportPreviewRow = ImportRow & {
  status: "valid" | "duplicate" | "error";
  reason: string;
};

function rpcError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function usersErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

export async function listAdminUsers() {
  const { data, error } = await supabase().rpc("admin_list_users");
  rpcError(error);
  return Array.isArray(data) ? (data as AdminUserRow[]) : [];
}

export async function viewAdminProfile(userId: string) {
  const { data, error } = await supabase().rpc("admin_view_profile", {
    p_target_user_id: userId,
  });
  rpcError(error);
  return data as ProfileSnapshot;
}

export async function setUserBan(userId: string, banned: boolean, reason: string) {
  const { error } = await supabase().rpc("admin_set_user_ban", {
    p_target_user_id: userId,
    p_is_banned: banned,
    p_reason: reason,
  });
  rpcError(error);
}

export async function updateUserProfile(
  userId: string,
  patch: { full_name: string; bio: string; subjects: string[] },
) {
  const { error } = await supabase().rpc("admin_update_user_profile", {
    p_target_user_id: userId,
    p_patch: patch,
  });
  rpcError(error);
}

function parseCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return [];
  return lines.map((line) => {
    const cells: string[] = [];
    let current = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else quoted = !quoted;
      } else if (char === "," && !quoted) {
        cells.push(current.trim());
        current = "";
      } else current += char;
    }
    cells.push(current.trim());
    return cells;
  });
}

function rowsFromCells(table: string[][]) {
  if (table.length === 0) return [];
  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const nameIndex = header.indexOf("full_name");
  const emailIndex = header.indexOf("email");
  const passwordIndex = header.indexOf("password");
  if (nameIndex < 0 || emailIndex < 0) throw new Error("Template must include full_name and email.");
  return table.slice(1).map((cells) => ({
    full_name: cells[nameIndex] ?? "",
    email: cells[emailIndex] ?? "",
    password: passwordIndex >= 0 ? (cells[passwordIndex] ?? "") : "",
  }));
}

export async function parseAccountFile(file: File) {
  if (file.name.toLowerCase().endsWith(".csv")) {
    return rowsFromCells(parseCsv(await file.text()));
  }
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    const table = await readSheet(file);
    return rowsFromCells(
      table.map((row) => row.map((cell) => (cell == null ? "" : String(cell)))),
    );
  }
  throw new Error("Upload a .csv or .xlsx file.");
}

export function previewImportRows(rows: ImportRow[], existingEmails: string[]) {
  const existing = new Set(existingEmails.map((email) => email.toLowerCase()));
  const seen = new Set<string>();
  return rows.map((row) => {
    const email = row.email.trim().toLowerCase();
    const full_name = row.full_name.trim();
    if (!full_name || !email || !email.includes("@")) {
      return { ...row, email, full_name, status: "error" as const, reason: "full_name and a valid email are required" };
    }
    if (seen.has(email) || existing.has(email)) {
      return { ...row, email, full_name, status: "duplicate" as const, reason: "duplicate email" };
    }
    seen.add(email);
    return { ...row, email, full_name, status: "valid" as const, reason: "" };
  });
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function importTesters(rows: ImportRow[]) {
  const session = await supabase().auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("Sign in as an admin.");
  const response = await fetch("/api/admin/import-testers", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rows }),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      isRecord(data) && typeof data.error === "string" ? data.error : "Import failed.";
    throw new Error(message);
  }
  if (!isRecord(data) || typeof data.credentialsCsv !== "string")
    throw new Error("Import returned an unexpected response.");
  return {
    created: typeof data.created === "number" ? data.created : 0,
    skipped: typeof data.skipped === "number" ? data.skipped : 0,
    credentialsCsv: data.credentialsCsv,
  };
}
