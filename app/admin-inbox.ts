import { supabase } from "./supabase";

export type InboxFilter = "all" | "onboarding" | "reapply" | "certificates" | "history";

export type InboxCard = {
  id: string;
  tutor_id: string;
  submission_type: string;
  status: string;
  full_name: string | null;
  subjects: string[];
  created_at: string;
  reviewed_at: string | null;
  admin_reason: string | null;
};

export type InboxCertificate = {
  id: string;
  title: string;
  file_url: string;
  status: string;
  review_note: string | null;
};

export type InboxRejection = {
  id: string;
  submission_type: string;
  admin_reason: string | null;
  reviewed_at: string | null;
};

export type InboxItem = {
  id: string;
  tutor_id: string;
  submission_type: string;
  status: string;
  admin_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  subjects: string[];
  contact_details: Record<string, unknown>;
  tutor_status: string | null;
  hourly_rate: number | null;
  currency: string | null;
  availability: Record<string, unknown>;
  misc_details: Record<string, unknown>;
  published: boolean;
  certificates: InboxCertificate[];
  rejections: InboxRejection[];
};

export type DashboardAudit = {
  id: string;
  action: string;
  admin_id: string;
  target_user_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type DashboardData = {
  pending_inbox: number | null;
  users: number | null;
  confirmed_tutors: number | null;
  testers: number | null;
  live_sittings: number | null;
  recent_bookings: number | null;
  recent_attempts: number | null;
  audit: DashboardAudit[];
};

export type AdminApiStatus = {
  clickMode: "stub" | "live";
  clickConfigured: boolean;
  supabaseServiceConfigured: boolean;
  webhookUrls: { clickPrepare: string; clickWebhook: string };
};

function rpcError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function inboxErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

export function collectLinks(value: unknown): string[] {
  const found: string[] = [];
  const visit = (item: unknown) => {
    if (typeof item === "string") {
      const matches = item.match(/https?:\/\/[^\s]+/g);
      if (matches) found.push(...matches);
      return;
    }
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (isRecord(item)) Object.values(item).forEach(visit);
  };
  visit(value);
  return [...new Set(found)];
}

export async function listInbox(filter: InboxFilter) {
  const { data, error } = await supabase().rpc("admin_list_inbox", { p_filter: filter });
  rpcError(error);
  return Array.isArray(data) ? (data as InboxCard[]) : [];
}

export async function getInboxItem(submissionId: string) {
  const { data, error } = await supabase().rpc("admin_get_inbox_item", {
    p_submission_id: submissionId,
  });
  rpcError(error);
  return data as InboxItem;
}

export async function reviewTutorSubmission(
  submissionId: string,
  decision: "approved" | "rejected",
  reason: string,
  publish: boolean,
) {
  const { data, error } = await supabase().rpc("admin_review_tutor_submission", {
    p_submission_id: submissionId,
    p_decision: decision,
    p_reason: reason,
    p_publish: publish,
  });
  rpcError(error);
  return data as InboxItem;
}

export async function setTutorPublished(tutorId: string, published: boolean) {
  const { data, error } = await supabase().rpc("admin_set_tutor_published", {
    p_tutor_id: tutorId,
    p_published: published,
  });
  rpcError(error);
  return data as { tutor_id: string; published: boolean };
}

export async function loadDashboard() {
  const { data, error } = await supabase().rpc("admin_dashboard");
  rpcError(error);
  return data as DashboardData;
}

export async function loadCooldownHours() {
  const { data, error } = await supabase()
    .from("app_settings")
    .select("value")
    .eq("key", "tutor_reapply_cooldown_hours")
    .maybeSingle();
  if (error) throw error;
  const raw = data?.value;
  if (typeof raw === "number" && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === "string" && /^[1-9][0-9]*$/.test(raw)) return Number(raw);
  return 24;
}

export async function updateCooldownHours(hours: number) {
  const { data, error } = await supabase().rpc("admin_update_app_setting", {
    p_key: "tutor_reapply_cooldown_hours",
    p_value: hours,
  });
  rpcError(error);
  return data as { key: string; value: number };
}

export async function signedCertificateUrl(path: string) {
  const { data, error } = await supabase()
    .storage.from("tutor-certificates")
    .createSignedUrl(path, 3600);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error("Could not create a certificate link.");
  return data.signedUrl;
}

export async function loadAdminApiStatus() {
  const session = await supabase().auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("Sign in as an admin.");
  const response = await fetch("/api/admin/status", {
    headers: { Authorization: "Bearer " + token },
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = isRecord(data) && typeof data.error === "string" ? data.error : "Could not load API status.";
    throw new Error(message);
  }
  if (
    !isRecord(data) ||
    (data.clickMode !== "stub" && data.clickMode !== "live") ||
    typeof data.clickConfigured !== "boolean" ||
    typeof data.supabaseServiceConfigured !== "boolean" ||
    !isRecord(data.webhookUrls)
  ) {
    throw new Error("API status returned an unexpected response.");
  }
  return data as AdminApiStatus;
}
