import { readState } from "../state";

export function bindRun() {
  const state = readState();
  process.env.E2E_RUN_ID = state.runId;
  return state;
}

export function tomorrowDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function words(count: number) {
  return Array.from({ length: count }, (_, i) => "word" + (i + 1)).join(" ");
}
