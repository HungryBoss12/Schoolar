import { supabase } from "./supabase";

export type TestType = "ielts" | "sat";
export type SittingStatus = "draft" | "scheduled" | "live" | "paused" | "ended";
export type AttemptStatus = "in_progress" | "paused" | "submitted" | "force_ended";
export type SectionKey =
  | "listening"
  | "reading"
  | "writing"
  | "ebrw_m1"
  | "ebrw_m2"
  | "math_m1"
  | "math_m2";
export type QuestionKind = "mcq" | "short" | "gap";

export type Question = {
  passage_id?: string;
  stimulus?: string;
  id: string;
  prompt: string;
  kind: QuestionKind;
  options: string[];
};

export type Passage = { id: string; title: string; text: string };
export type WritingTask = {
  id: string;
  title: string;
  prompt: string;
  min_words: number;
  image_url: string | null;
};

export type SectionPayload = {
  audio_url: string | null;
  questions: Question[];
  passages: Passage[];
  tasks: WritingTask[];
};

export type SanitizedSection = {
  id: string;
  section_key: SectionKey;
  order_index: number;
  duration_seconds: number;
  payload: SectionPayload;
};

export type ScoreMap = Record<string, unknown>;

export type AttemptSession = {
  attempt_id: string;
  status: AttemptStatus;
  sitting_status: SittingStatus;
  current_section_key: SectionKey | null;
  section_started_at: string | null;
  section_ends_at: string | null;
  answers: Record<string, unknown>;
  section_scores: ScoreMap;
  total_score: number | null;
  submitted_at: string | null;
  test: {
    id: string;
    type: TestType;
    title: string;
    description: string | null;
    details: Record<string, unknown>;
  };
  section: SanitizedSection | null;
};

export type AttemptSummary = {
  id: string;
  test_id: string;
  status: AttemptStatus;
  current_section_key: string | null;
  section_scores: ScoreMap;
  total_score: number | null;
  submitted_at: string | null;
  created_at: string;
  title: string;
  type: TestType;
  sitting_status: SittingStatus;
};

export type SectionAnswers = {
  responses: Record<string, string>;
  flags: Record<string, boolean>;
};

const sectionKeys: SectionKey[] = [
  "listening",
  "reading",
  "writing",
  "ebrw_m1",
  "ebrw_m2",
  "math_m1",
  "math_m2",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isSectionKey(value: unknown): value is SectionKey {
  return typeof value === "string" && sectionKeys.some((key) => key === value);
}

function isTestType(value: unknown): value is TestType {
  return value === "ielts" || value === "sat";
}

function isSittingStatus(value: unknown): value is SittingStatus {
  return (
    value === "draft" ||
    value === "scheduled" ||
    value === "live" ||
    value === "paused" ||
    value === "ended"
  );
}

function isAttemptStatus(value: unknown): value is AttemptStatus {
  return (
    value === "in_progress" ||
    value === "paused" ||
    value === "submitted" ||
    value === "force_ended"
  );
}

function parseQuestion(value: unknown): Question | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.prompt !== "string")
    return null;
  const kind: QuestionKind =
    value.kind === "mcq" || value.kind === "gap" || value.kind === "short" ? value.kind : "short";
  const options = Array.isArray(value.options)
    ? value.options.filter((item): item is string => typeof item === "string")
    : [];
  return { id: value.id, prompt: value.prompt, kind, options, passage_id: asString(value.passage_id), stimulus: asString(value.stimulus) };
}

function parsePassage(value: unknown): Passage | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.text !== "string") return null;
  return { id: value.id, title: asString(value.title) || "Passage", text: value.text };
}

function parseTask(value: unknown): WritingTask | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.prompt !== "string")
    return null;
  return {
    id: value.id,
    title: asString(value.title) || "Task",
    prompt: value.prompt,
    min_words: asNumber(value.min_words) ?? 0,
    image_url: typeof value.image_url === "string" && value.image_url ? value.image_url : null,
  };
}

export async function signedTestMedia(path: string | null) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const { data, error } = await supabase().storage.from("test-media").createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export function parsePayload(value: unknown): SectionPayload {
  const row = isRecord(value) ? value : {};
  return {
    audio_url: typeof row.audio_url === "string" && row.audio_url ? row.audio_url : null,
    questions: Array.isArray(row.questions)
      ? row.questions.map(parseQuestion).filter((item): item is Question => item !== null)
      : [],
    passages: Array.isArray(row.passages)
      ? row.passages.map(parsePassage).filter((item): item is Passage => item !== null)
      : [],
    tasks: Array.isArray(row.tasks)
      ? row.tasks.map(parseTask).filter((item): item is WritingTask => item !== null)
      : [],
  };
}

function parseSection(value: unknown): SanitizedSection | null {
  if (!isRecord(value) || typeof value.id !== "string" || !isSectionKey(value.section_key))
    return null;
  return {
    id: value.id,
    section_key: value.section_key,
    order_index: asNumber(value.order_index) ?? 0,
    duration_seconds: asNumber(value.duration_seconds) ?? 0,
    payload: parsePayload(value.payload),
  };
}

export function parseSession(value: unknown): AttemptSession {
  if (!isRecord(value) || typeof value.attempt_id !== "string" || !isRecord(value.test))
    throw new Error("Could not read this test session.");
  if (!isAttemptStatus(value.status) || !isSittingStatus(value.sitting_status))
    throw new Error("Could not read this test session.");
  if (!isTestType(value.test.type) || typeof value.test.id !== "string")
    throw new Error("Could not read this test session.");
  return {
    attempt_id: value.attempt_id,
    status: value.status,
    sitting_status: value.sitting_status,
    current_section_key: isSectionKey(value.current_section_key) ? value.current_section_key : null,
    section_started_at: typeof value.section_started_at === "string" ? value.section_started_at : null,
    section_ends_at: typeof value.section_ends_at === "string" ? value.section_ends_at : null,
    answers: isRecord(value.answers) ? value.answers : {},
    section_scores: isRecord(value.section_scores) ? value.section_scores : {},
    total_score: asNumber(value.total_score),
    submitted_at: typeof value.submitted_at === "string" ? value.submitted_at : null,
    test: {
      id: value.test.id,
      type: value.test.type,
      title: asString(value.test.title) || "Mock test",
      description: typeof value.test.description === "string" ? value.test.description : null,
      details: isRecord(value.test.details) ? value.test.details : {},
    },
    section: parseSection(value.section),
  };
}

function parseSummary(value: unknown): AttemptSummary | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.test_id !== "string")
    return null;
  if (!isAttemptStatus(value.status) || !isTestType(value.type) || !isSittingStatus(value.sitting_status))
    return null;
  return {
    id: value.id,
    test_id: value.test_id,
    status: value.status,
    current_section_key: typeof value.current_section_key === "string" ? value.current_section_key : null,
    section_scores: isRecord(value.section_scores) ? value.section_scores : {},
    total_score: asNumber(value.total_score),
    submitted_at: typeof value.submitted_at === "string" ? value.submitted_at : null,
    created_at: typeof value.created_at === "string" ? value.created_at : "",
    title: asString(value.title) || "Mock test",
    type: value.type,
    sitting_status: value.sitting_status,
  };
}

export function readSectionAnswers(answers: Record<string, unknown>, sectionKey: string): SectionAnswers {
  const raw = answers[sectionKey];
  if (!isRecord(raw)) return { responses: {}, flags: {} };
  const source = isRecord(raw.responses) ? raw.responses : raw;
  const responses: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (key === "flags" || key === "responses") continue;
    if (typeof value === "string") responses[key] = value;
  }
  const flags: Record<string, boolean> = {};
  if (isRecord(raw.flags)) {
    for (const [key, value] of Object.entries(raw.flags)) flags[key] = value === true;
  }
  return { responses, flags };
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function testingErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

function rpcError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function enterTestByCode(code: string) {
  const { data, error } = await supabase().rpc("enter_test_by_code", { p_code: code });
  rpcError(error);
  return parseSession(data);
}

export async function saveAttemptAnswers(
  attemptId: string,
  sectionKey: string,
  answers: SectionAnswers,
) {
  const { data, error } = await supabase().rpc("save_attempt_answers", {
    p_attempt_id: attemptId,
    p_section_key: sectionKey,
    p_answers: answers,
  });
  rpcError(error);
  return parseSession(data);
}

export async function advanceOrSubmitSection(attemptId: string, sectionKey: string) {
  const { data, error } = await supabase().rpc("advance_or_submit_section", {
    p_attempt_id: attemptId,
    p_section_key: sectionKey,
  });
  rpcError(error);
  return parseSession(data);
}

export async function getAttemptSession(attemptId: string) {
  const { data, error } = await supabase().rpc("get_attempt_session", {
    p_attempt_id: attemptId,
  });
  rpcError(error);
  return parseSession(data);
}

export async function listMyAttempts() {
  const { data, error } = await supabase().rpc("list_my_attempts");
  rpcError(error);
  if (!Array.isArray(data)) return [];
  return data.map(parseSummary).filter((item): item is AttemptSummary => item !== null);
}

export function sectionLabel(key: string | null) {
  switch (key) {
    case "listening":
      return "Listening";
    case "reading":
      return "Reading";
    case "writing":
      return "Writing";
    case "ebrw_m1":
      return "EBRW M1";
    case "ebrw_m2":
      return "EBRW M2";
    case "math_m1":
      return "Math M1";
    case "math_m2":
      return "Math M2";
    default:
      return "Section";
  }
}

export function formatRemaining(endsAt: string | null, now = Date.now()) {
  if (!endsAt) return "—";
  const remaining = Math.max(0, new Date(endsAt).getTime() - now);
  const total = Math.floor(remaining / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
