import { chromium } from "playwright-core";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
mkdirSync("data", { recursive: true });
const dir = mkdtempSync("data/tests-");
const env = {
  ...process.env,
  SCHOOLAR_DB: dir + "/test.db",
  HIDE_SAMPLES: "0",
};
const worker = process.argv.includes("--worker");
const key = crypto.randomUUID();
const url = "http://127.0.0.1:3192";
const server = spawn(
  process.execPath,
  worker
    ? [
        "node_modules/wrangler/bin/wrangler.js",
        "dev",
        "--local",
        "--ip",
        "127.0.0.1",
        "--port",
        "3192",
        "--persist-to",
        dir,
        "--var",
        "ADMIN_SETUP_TOKEN:" + key,
      ]
    : [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "3192",
      ],
  { env, stdio: "inherit" },
);
let browser;
try {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw Error("Test server failed");
    await delay(150);
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  const click = (p, name) => button(p, name).click();
  const fill = (p, name, text) => p.locator('[name="' + name + '"]').fill(text);
  const see = (p, text) =>
    p.getByText(text, { exact: false }).first().waitFor();
  async function signup(name) {
    const p = await browser.newPage();
    p.setDefaultTimeout(10000);
    p.on("pageerror", (err) => console.error(err));
    await p.goto(url);
    await click(p, "Sign up");
    await fill(p, "name", name);
    await fill(p, "email", name + "@example.org");
    await fill(p, "password", "testing-12345");
    await click(p, "Create account");
    await button(p, "Dashboard").waitFor();
    return p;
  }
  const admin = await signup("staff"),
    student = await signup("learner"),
    teacher = await signup("teacher");
  if (worker) {
    assert.equal(
      (await fetch(url + "/api/admin", { method: "POST" })).status,
      403,
    );
    assert.equal(
      (
        await fetch(url + "/api/admin", {
          method: "POST",
          headers: { Authorization: "Bearer " + key },
          body: "staff@example.org",
        })
      ).status,
      204,
    );
  } else
    execFileSync(process.execPath, ["scripts/admin.mjs", "staff@example.org"], {
      env,
    });
  await click(teacher, "Dashboard");
  await click(teacher, "Log out");
  await click(teacher, "Log in");
  await fill(teacher, "email", "teacher@example.org");
  await fill(teacher, "password", "testing-12345");
  await teacher
    .locator("dialog")
    .getByRole("button", { name: "Log in", exact: true })
    .click();
  await button(teacher, "Dashboard").waitFor();
  await click(teacher, "Become a tutor");
  for (const [k, v] of Object.entries({
    subject: "Geometry",
    certificate: "Example",
    link: "https://example.org",
    rate: "25",
    bio: "Testing tutor",
  }))
    await fill(teacher, k, v);
  await teacher.locator("[name=hours]").first().check();
  await click(teacher, "Submit for review");
  await see(teacher, "pending");
  await admin.reload();
  await click(admin, "Dashboard");
  await click(admin, "approve");
  await button(admin, "approve").waitFor({ state: "hidden" });
  await student.reload();
  await click(student, "Find a tutor");
  await click(student, "Save teacher");
  await click(student, "Saved");
  await student.locator("button.card").first().click();
  await student
    .locator("dialog select option")
    .nth(1)
    .waitFor({ state: "attached" });
  await student.locator("dialog select").selectOption({ index: 1 });
  await click(student, "Confirm booking");
  await see(student, "teacher@example.org");
  await teacher.reload();
  await see(teacher, "Teaching learner");
  console.log("Passed tutor review, favorites and booking");
  await click(admin, "Manage IELTS mocks");
  await admin.getByText("Schedule a mock").click();
  await fill(admin, "title", "Spring sitting");
  await fill(admin, "room", "Main hall");
  await fill(admin, "date", "2027-02-17T10:00");
  await click(admin, "Create sitting");
  await click(admin, "1");
  await fill(admin, "email", "learner@example.org");
  await click(admin, "Assign seat");
  admin.on("dialog", (d) => d.accept());
  student.on("dialog", (d) => d.accept());
  await click(admin, "Start Listening");
  await see(admin, "Start Reading");
  await click(student, "IELTS mock tests");
  await student.reload();
  await see(student, "Seat 1");
  await fill(student, "q0", "Museum");
  await student.getByText("Saved", { exact: true }).waitFor();
  await student.reload();
  await student.locator("[name=q0]").waitFor();
  assert.equal(await student.locator("[name=q0]").inputValue(), "Museum");
  await click(student, "Submit");
  await see(student, "Submitted.");
  await admin.reload();
  await admin.getByText(/Seats ·/).click();
  await click(admin, "1");
  await admin.getByText("Listening · Submitted").click();
  await see(admin, "1. Museum");
  await click(admin, "Start Reading");
  await see(student, "Reading ·");
  await teacher.goto(url + "/#mocks");
  await teacher.reload();
  await see(teacher, "No sittings assigned");
  console.log(
    "Passed admin seating, student isolation, section control, autosave and submission",
  );
} finally {
  await browser?.close();
  server.kill();
  if (worker) await delay(450);
  rmSync(dir, { recursive: true, force: true });
}
