import { readFileSync, writeFileSync } from "node:fs";
import { STATE_PATH } from "./env";

export type RunState = {
  runId: string;
  emails: string[];
  userIds: string[];
  tutorName: string;
  tutorEmail: string;
  tutorPassword: string;
  tutorId: string;
  padminEmail: string;
  padminPassword: string;
  tadminEmail: string;
  tadminPassword: string;
  testerEmail: string;
  testerPassword: string;
  ieltsTitle: string;
  satTitle: string;
  ieltsCode: string;
  satCode: string;
  ieltsTestId: string;
  satTestId: string;
};

export function writeState(state: RunState) {
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

export function readState(): RunState {
  return JSON.parse(readFileSync(STATE_PATH, "utf8")) as RunState;
}

export function patchState(patch: Partial<RunState>) {
  writeState({ ...readState(), ...patch });
}
