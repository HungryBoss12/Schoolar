import { existsSync, readFileSync } from "node:fs";
import { loadE2eEnv, STATE_PATH } from "./env";
import {
  deleteAuthUser,
  findAuthUser,
  listStorage,
  removeStorage,
  rest,
} from "./supabase-admin";
import type { RunState } from "./state";

export default async function globalTeardown() {
  loadE2eEnv();
  if (!existsSync(STATE_PATH)) return;
  const state = JSON.parse(readFileSync(STATE_PATH, "utf8")) as RunState;
  const emails = new Set(state.emails);
  const ids = new Set(state.userIds);

  const leftovers = await rest("profiles?select=id&full_name=like.E2E*");
  for (const row of (leftovers.body as Array<{ id: string }>) ?? []) ids.add(row.id);
  for (const email of emails) {
    const user = await findAuthUser(email);
    if (user) ids.add(user.id);
  }

  const idList = [...ids];
  if (idList.length) {
    const inFilter = `(${idList.join(",")})`;
    await rest(`messages?sender_id=in.${inFilter}`, { method: "DELETE" });
    await rest(`conversations?or=(student_id.in.${inFilter},tutor_id.in.${inFilter})`, {
      method: "DELETE",
    });
    await rest(`bookings?or=(student_id.in.${inFilter},tutor_id.in.${inFilter})`, {
      method: "DELETE",
    });
    await rest(`tutor_likes?or=(student_id.in.${inFilter},tutor_id.in.${inFilter})`, {
      method: "DELETE",
    });
    await rest(`test_attempts?tester_id=in.${inFilter}`, { method: "DELETE" });
    await rest(`tutor_certificates?tutor_id=in.${inFilter}`, { method: "DELETE" });
    await rest(`tutor_review_submissions?tutor_id=in.${inFilter}`, { method: "DELETE" });
    await rest(`tutor_profiles?user_id=in.${inFilter}`, { method: "DELETE" });
    await rest(`admin_audit_logs?or=(admin_id.in.${inFilter},target_user_id.in.${inFilter})`, {
      method: "DELETE",
    });
  }

  if (state.ieltsTestId || state.satTestId) {
    const tests = [state.ieltsTestId, state.satTestId].filter(Boolean);
    const testFilter = `(${tests.join(",")})`;
    await rest(`test_attempts?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`test_answer_keys?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`test_sections?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`tests?id=in.${testFilter}`, { method: "DELETE" });
  }

  const titled = await rest(
    `tests?select=id&or=(title.eq.${encodeURIComponent(state.ieltsTitle)},title.eq.${encodeURIComponent(state.satTitle)})`,
  );
  const extra = ((titled.body as Array<{ id: string }>) ?? []).map((row) => row.id);
  if (extra.length) {
    const testFilter = `(${extra.join(",")})`;
    await rest(`test_attempts?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`test_answer_keys?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`test_sections?test_id=in.${testFilter}`, { method: "DELETE" });
    await rest(`tests?id=in.${testFilter}`, { method: "DELETE" });
  }

  for (const id of idList) {
    await removeStorage("avatars", await listStorage("avatars", id));
    await removeStorage("tutor-certificates", await listStorage("tutor-certificates", id));
    await rest(`profiles?id=eq.${id}`, { method: "DELETE" });
    await deleteAuthUser(id);
  }

  await rest("app_settings?key=eq.tutor_reapply_cooldown_hours", {
    method: "PATCH",
    body: JSON.stringify({ value: 24 }),
  });

}
