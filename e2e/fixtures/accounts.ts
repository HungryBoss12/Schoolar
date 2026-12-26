import { resolve } from "node:path";
import { E2E_PASSWORD, e2eEmail } from "../env";
import { patchState, readState } from "../state";

export function certPath() {
  return resolve("e2e/fixtures/certificate.png");
}

export function rememberAccount(email: string, userId?: string) {
  const state = readState();
  if (!state.emails.includes(email)) state.emails.push(email);
  if (userId && !state.userIds.includes(userId)) state.userIds.push(userId);
  patchState({ emails: state.emails, userIds: state.userIds });
}

export function newStudent(tag: string) {
  const email = e2eEmail(tag);
  rememberAccount(email);
  return { email, password: E2E_PASSWORD };
}

export function newTutor(tag: string) {
  const email = e2eEmail(tag);
  rememberAccount(email);
  return { email, password: E2E_PASSWORD, name: "E2E Tutor " + tag + " " + readState().runId };
}
