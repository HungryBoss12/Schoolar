import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const url = "http://127.0.0.1:3192";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3192"],
  { stdio: "inherit" },
);
let browser;
try {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw Error("Test server failed");
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(200);
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(url + "/register");
  await page.getByRole("heading", { name: "Who is this?" }).waitFor();
  await page.getByRole("button", { name: "Tutor", exact: true }).click();
  await page.getByRole("heading", { name: "Tutor sign up" }).waitFor();
  await page.goto(url + "/login");
  await page.getByRole("heading", { name: "Log in" }).waitFor();
  assert.equal(await page.getByRole("heading", { name: "Who is this?" }).count(), 0);
  await page.goto(url + "/student");
  await page.waitForURL("**/login");
  console.log("Passed register, login, and student route guard");
} finally {
  await browser?.close();
  server.kill();
}
