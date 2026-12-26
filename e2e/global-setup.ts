import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  E2E_PASSWORD,
  e2eEmail,
  loadE2eEnv,
  requireEnv,
} from "./env";
import {
  createConfirmedUser,
  passwordLogin,
  rest,
  upsertProfile,
} from "./supabase-admin";
import { writeState, type RunState } from "./state";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export default async function globalSetup() {
  loadE2eEnv();
  requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const masterEmail = requireEnv("E2E_MASTER_EMAIL");
  const masterPassword = requireEnv("E2E_MASTER_PASSWORD");
  await passwordLogin(masterEmail, masterPassword);

  const runId = Date.now().toString(36);
  process.env.E2E_RUN_ID = runId;
  mkdirSync(resolve("e2e/fixtures"), { recursive: true });
  writeFileSync(resolve("e2e/fixtures/certificate.png"), PNG);

  const weekly = {
    weekly: {
      sun: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      mon: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      tue: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      wed: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      thu: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      fri: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
      sat: [{ start: "10:00", end: "11:00" }, { start: "14:00", end: "15:00" }],
    },
  };

  const tutorEmail = e2eEmail("seed-tutor");
  const tutorName = "E2E Seed Tutor " + runId;
  const tutorId = await createConfirmedUser(tutorEmail, E2E_PASSWORD);
  await upsertProfile({
    id: tutorId,
    role: "tutor",
    tutor_status: "confirmed",
    full_name: tutorName,
    bio: "Published counterpart for booking checks.",
    subjects: ["Mathematics"],
    contact_details: { text: "Telegram e2e" },
    is_banned: false,
    onboarding_completed: true,
  });
  const tutorProfile = await rest("tutor_profiles", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      user_id: tutorId,
      teaching_subjects: ["Mathematics"],
      hourly_rate: 120000,
      currency: "UZS",
      availability: weekly,
      published: true,
    }),
  });
  if (!tutorProfile.res.ok)
    throw new Error("Could not seed published tutor profile.");

  const padminEmail = e2eEmail("padmin");
  const tadminEmail = e2eEmail("tadmin");
  const padminId = await createConfirmedUser(padminEmail, E2E_PASSWORD);
  const tadminId = await createConfirmedUser(tadminEmail, E2E_PASSWORD);
  await upsertProfile({
    id: padminId,
    role: "padmin",
    full_name: "E2E Platform Admin",
    is_banned: false,
    onboarding_completed: true,
  });
  await upsertProfile({
    id: tadminId,
    role: "tadmin",
    full_name: "E2E Test Admin",
    is_banned: false,
    onboarding_completed: true,
  });

  const state: RunState = {
    runId,
    emails: [tutorEmail, padminEmail, tadminEmail],
    userIds: [tutorId, padminId, tadminId],
    tutorName,
    tutorEmail,
    tutorPassword: E2E_PASSWORD,
    tutorId,
    padminEmail,
    padminPassword: E2E_PASSWORD,
    tadminEmail,
    tadminPassword: E2E_PASSWORD,
    testerEmail: "",
    testerPassword: E2E_PASSWORD,
    ieltsTitle: "E2E IELTS " + runId,
    satTitle: "E2E SAT " + runId,
    ieltsCode: "",
    satCode: "",
    ieltsTestId: "",
    satTestId: "",
  };
  writeState(state);
}
