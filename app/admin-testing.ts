import { supabase } from "./supabase";
import type { SittingStatus, TestType } from "./testing";
import { parseBeyondSat } from "./beyond-sat";

export { parseBeyondSat };
export type { SatModuleKey, SatPreview } from "./beyond-sat";

export type CodeStatus = "active" | "locked" | "revoked";

export type AdminTestRow = {
  id: string;
  type: TestType;
  title: string;
  description: string | null;
  test_code: string;
  code_status: CodeStatus;
  sitting_status: SittingStatus;
  created_at: string;
};

export type IeltsQuestionDraft = {
  id: string;
  prompt: string;
  kind: "mcq" | "short" | "gap";
  options: string;
  answer: string;
};

export type IeltsDraft = {
  title: string;
  description: string;
  listeningMinutes: number;
  readingMinutes: number;
  writingMinutes: number;
  audioPath: string;
  listening: IeltsQuestionDraft[];
  passageTitle: string;
  passageText: string;
  reading: IeltsQuestionDraft[];
  task1: string;
  task2: string;
  task1Image: string;
  task2Image: string;
};

export type MonitorRow = {
  attempt_id: string;
  tester_name: string;
  current_section_key: string | null;
  answered_count: number;
  remaining_seconds: number | null;
  last_heartbeat_at: string | null;
  status: string;
};

export type StatsResult = {
  sittings: number;
  attempts: number;
  completion_rate: number | null;
  ielts_average: number | null;
  sat_average: number | null;
  sat_ebrw_average: number | null;
  sat_math_average: number | null;
  results: Array<{
    attempt_id: string;
    test_id: string;
    title: string;
    type: TestType;
    tester_name: string;
    status: string;
    total_score: number | null;
    submitted_at: string | null;
  }>;
};

function rpcError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function emptyQuestion(): IeltsQuestionDraft {
  return { id: "", prompt: "", kind: "short", options: "", answer: "" };
}

export function emptyIeltsDraft(): IeltsDraft {
  return {
    title: "",
    description: "",
    listeningMinutes: 30,
    readingMinutes: 60,
    writingMinutes: 60,
    audioPath: "",
    listening: [emptyQuestion()],
    passageTitle: "",
    passageText: "",
    reading: [emptyQuestion()],
    task1: "",
    task2: "",
    task1Image: "",
    task2Image: "",
  };
}

function questionsFromDraft(rows: IeltsQuestionDraft[]) {
  return rows
    .filter((row) => row.id.trim() && row.prompt.trim())
    .map((row) => ({
      id: row.id.trim(),
      prompt: row.prompt.trim(),
      kind: row.kind,
      options: row.options
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    }));
}

function answersFromDraft(rows: IeltsQuestionDraft[]) {
  const answers: Record<string, string> = {};
  for (const row of rows) {
    if (row.id.trim() && row.answer.trim()) answers[row.id.trim()] = row.answer.trim();
  }
  return answers;
}

export function ieltsPayload(draft: IeltsDraft) {
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    details: {},
    sections: {
      listening: {
        duration_seconds: Math.max(1, Math.round(draft.listeningMinutes * 60)),
        payload: {
          audio_url: draft.audioPath || null,
          questions: questionsFromDraft(draft.listening),
        },
        answer_key: answersFromDraft(draft.listening),
      },
      reading: {
        duration_seconds: Math.max(1, Math.round(draft.readingMinutes * 60)),
        payload: {
          passages: [
            {
              id: "p1",
              title: draft.passageTitle.trim() || "Passage",
              text: draft.passageText,
            },
          ],
          questions: questionsFromDraft(draft.reading),
        },
        answer_key: answersFromDraft(draft.reading),
      },
      writing: {
        duration_seconds: Math.max(1, Math.round(draft.writingMinutes * 60)),
        payload: {
          tasks: [
            {
              id: "task1",
              title: "Task 1",
              prompt: draft.task1,
              min_words: 150,
              image_url: draft.task1Image || null,
            },
            {
              id: "task2",
              title: "Task 2",
              prompt: draft.task2,
              min_words: 250,
              image_url: draft.task2Image || null,
            },
          ],
        },
      },
    },
  };
}

export async function listAdminTests() {
  const { data, error } = await supabase()
    .from("tests")
    .select("id, type, title, description, test_code, code_status, sitting_status, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as AdminTestRow[];
}

export async function loadAdminTest(testId: string) {
  const test = await supabase().from("tests").select("*").eq("id", testId).maybeSingle();
  if (test.error) throw test.error;
  const sections = await supabase().from("test_sections").select("*").eq("test_id", testId);
  if (sections.error) throw sections.error;
  const keys = await supabase()
    .from("test_answer_keys")
    .select("section_id, answer_key")
    .in(
      "section_id",
      (sections.data ?? []).map((row) => row.id),
    );
  if (keys.error) throw keys.error;
  return { test: test.data, sections: sections.data ?? [], keys: keys.data ?? [] };
}

export async function saveIeltsTest(testId: string | null, draft: IeltsDraft) {
  const { data, error } = await supabase().rpc("admin_save_ielts_test", {
    p_test_id: testId,
    p_test: ieltsPayload(draft),
  });
  rpcError(error);
  if (typeof data !== "string") throw new Error("Could not save the IELTS test.");
  return data;
}

export async function saveSatTest(testId: string | null, payload: Record<string, unknown>) {
  const { data, error } = await supabase().rpc("admin_save_sat_test", {
    p_test_id: testId,
    p_test: payload,
  });
  rpcError(error);
  if (typeof data !== "string") throw new Error("Could not save the SAT test.");
  return data;
}

export async function publishTest(testId: string) {
  const { data, error } = await supabase().rpc("admin_publish_test", { p_test_id: testId });
  rpcError(error);
  return data as { id: string; test_code: string; code_status: CodeStatus; sitting_status: SittingStatus };
}

export async function startTest(testId: string) {
  const { error } = await supabase().rpc("admin_start_test", { p_test_id: testId });
  rpcError(error);
}

export async function pauseTest(testId: string) {
  const { error } = await supabase().rpc("admin_pause_test", { p_test_id: testId });
  rpcError(error);
}

export async function endTest(testId: string) {
  const { error } = await supabase().rpc("admin_end_test", { p_test_id: testId });
  rpcError(error);
}

export async function setCodeStatus(testId: string, status: CodeStatus) {
  const { error } = await supabase().rpc("admin_set_code_status", {
    p_test_id: testId,
    p_status: status,
  });
  rpcError(error);
}

export async function loadMonitor(testId: string) {
  const { data, error } = await supabase().rpc("admin_live_monitor", { p_test_id: testId });
  rpcError(error);
  return Array.isArray(data) ? (data as MonitorRow[]) : [];
}

export async function loadStats(input: {
  testId: string;
  type: string;
  from: string;
  to: string;
}) {
  const { data, error } = await supabase().rpc("admin_stats", {
    p_test_id: input.testId || null,
    p_type: input.type || null,
    p_from: input.from ? new Date(input.from).toISOString() : null,
    p_to: input.to ? new Date(input.to + "T23:59:59").toISOString() : null,
  });
  rpcError(error);
  return data as StatsResult;
}

export async function loadWritingReview(attemptId: string) {
  const { data, error } = await supabase().rpc("admin_get_writing_review", {
    p_attempt_id: attemptId,
  });
  rpcError(error);
  return data as {
    attempt_id: string;
    tester_name: string;
    title: string;
    writing: Record<string, unknown>;
    writing_score: Record<string, unknown>;
  };
}

export async function saveWritingBand(
  attemptId: string,
  task1: number,
  task2: number,
  band: number,
) {
  const { error } = await supabase().rpc("admin_set_writing_band", {
    p_attempt_id: attemptId,
    p_task1: task1,
    p_task2: task2,
    p_band: band,
  });
  rpcError(error);
}

export async function uploadTestMedia(testId: string, folder: string, file: File) {
  const path = `${testId}/${folder}/${Date.now()}-${file.name.replaceAll(" ", "-")}`;
  const uploaded = await supabase().storage.from("test-media").upload(path, file, { upsert: true });
  if (uploaded.error) throw uploaded.error;
  return path;
}

export function adminErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

export function formatMetric(value: number | null | undefined, digits = 1) {
  if (value == null || Number.isNaN(value)) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}
