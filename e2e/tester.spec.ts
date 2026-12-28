import { expect, test } from "@playwright/test";
import { login } from "./fixtures/auth";
import { bindRun, words } from "./fixtures/run";
import { watchAnswerKeyLeaks } from "./fixtures/network";
import { passwordLogin, rpcAs } from "./supabase-admin";

async function answerVisibleQuestions(page: import("@playwright/test").Page) {
  const radios = page.locator('input[type="radio"]');
  const radioCount = await radios.count();
  const seen = new Set<string>();
  for (let i = 0; i < radioCount; i++) {
    const name = await radios.nth(i).getAttribute("name");
    if (!name || seen.has(name)) continue;
    seen.add(name);
    await radios.nth(i).check();
  }
  const inputs = page.locator(".exam-question input:not([type=radio])");
  for (let i = 0; i < (await inputs.count()); i++) {
    if (await inputs.nth(i).isEnabled()) await inputs.nth(i).fill("7:30");
  }
  const areas = page.locator("textarea");
  for (let i = 0; i < (await areas.count()); i++) {
    if (await areas.nth(i).isEnabled())
      await areas.nth(i).fill(words(i === 0 ? 160 : 260));
  }
}

test.describe("tester sittings", () => {
  test("sits IELTS and SAT, sees pause/end banners, and never receives keys", async ({
    browser,
    page,
  }) => {
    const state = bindRun();
    expect(state.testerEmail, "tadmin spec must import a tester first").toBeTruthy();
    expect(state.ieltsCode).toBeTruthy();
    expect(state.satCode).toBeTruthy();

    const admin = await browser.newPage();
    await login(admin, state.tadminEmail, state.tadminPassword);
    await admin.goto("/admin/control");
    await admin.getByLabel("Test").selectOption({ label: `${state.ieltsTitle} · paused` });
    await admin.getByRole("button", { name: "Start" }).click();

    const leaks = watchAnswerKeyLeaks(page);
    await login(page, state.testerEmail, state.testerPassword);
    await page.goto("/tester/enter");
    await page.getByLabel("Test code").fill(state.ieltsCode);
    await page.getByRole("button", { name: "Start test" }).click();
    await page.waitForURL("**/tester/exam**");
    await expect(page.getByText("Listening", { exact: true })).toBeVisible();

    await admin.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("This sitting is paused.")).toBeVisible({ timeout: 15_000 });
    await admin.getByRole("button", { name: "Start" }).click();
    await expect(page.getByText("This sitting is paused.")).toHaveCount(0, { timeout: 15_000 });

    await answerVisibleQuestions(page);
    await page.getByRole("button", { name: "Submit section" }).click();
    await expect(page.getByText("Reading", { exact: true })).toBeVisible();
    await answerVisibleQuestions(page);
    await page.getByRole("button", { name: "Submit section" }).click();
    await expect(page.getByText("Writing", { exact: true })).toBeVisible();
    await answerVisibleQuestions(page);
    await page.getByRole("button", { name: "Submit test" }).click();
    await page.waitForURL("**/tester/results**");
    await expect(page.getByRole("heading", { name: /Test results/i })).toBeVisible();

    await admin.goto("/admin/stats");
    await admin.getByRole("button", { name: "Writing" }).first().click();
    await admin.getByLabel("Task 1").fill("6");
    await admin.getByLabel("Task 2").fill("6.5");
    await admin.getByLabel("Band").fill("6.5");
    await admin.getByRole("button", { name: "Save band" }).click();
    await expect(admin.getByText("Writing band saved.")).toBeVisible();

    await admin.goto("/admin/control");
    await admin.getByLabel("Test").selectOption({ label: `${state.satTitle} · scheduled` });
    await admin.getByRole("button", { name: "Start" }).click();

    await page.goto("/tester/enter");
    await page.getByLabel("Test code").fill(state.satCode);
    await page.getByRole("button", { name: "Start test" }).click();
    await page.waitForURL("**/tester/exam**");
    for (const title of ["Section 1, Module 1", "Section 1, Module 2", "Section 2, Module 1", "Section 2, Module 2"]) {
      await expect(page.getByRole("heading", {name: new RegExp(title)})).toBeVisible();
      for (;;) {
        const choice = page.getByRole("radio").first();
        if (await choice.count()) await choice.press("Space");
        else await page.getByLabel("Your answer").fill("4");
        const next = page.getByRole("button", { name: "Next", exact: true });
        if (!await next.count()) break;
        await next.click();
      }
      await page.getByRole("button", { name: "Review & Submit" }).click();
      await page.getByRole("button", { name: "Submit module" }).click();
    }
    await page.waitForURL("**/tester/results**");

    await admin.goto("/admin/control");
    await admin.getByLabel("Test").selectOption({ label: `${state.satTitle} · live` });
    await admin.getByRole("button", { name: "End" }).click();
    await admin.close();

    await page.goto("/tester/profile");
    await expect(page.getByRole("heading", { name: /Tester profile/i })).toBeVisible();
    await expect(page.getByText("Results history")).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Profile saved.")).toBeVisible();

    await page.goto("/student");
    await page.waitForURL("**/tester");
    const session = await passwordLogin(state.testerEmail, state.testerPassword);
    const blocked = await rpcAs(session.token, "lock_and_create_booking", {
      p_tutor_id: state.tutorId,
      p_slot_start: new Date(Date.now() + 86400000).toISOString(),
      p_slot_end: new Date(Date.now() + 90000000).toISOString(),
      p_location: "Library",
      p_notes: "",
    });
    expect(blocked.res.ok).toBeFalsy();
    leaks.assertClean();
  });
});
