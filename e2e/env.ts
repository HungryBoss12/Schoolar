import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const SUPABASE_URL = "https://fzlawmxazlqcbmwvuzpm.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n";
export const E2E_PASSWORD = "E2eSchoolar!234";
export const STATE_PATH = resolve("e2e/.run-state.json");

function parseEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const cut = line.indexOf("=");
    if (cut < 1) continue;
    const key = line.slice(0, cut).trim();
    let value = line.slice(cut + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    )
      value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}

export function loadE2eEnv() {
  parseEnvFile(resolve(".dev.vars"));
  parseEnvFile(resolve(".env.e2e"));
}

export function requireEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for Playwright E2E.`);
  return value;
}

export function runId() {
  return process.env.E2E_RUN_ID || "local";
}

export function e2eEmail(role: string) {
  return `e2e-${runId()}-${role}@mail.com`;
}
