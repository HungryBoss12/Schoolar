import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { login } from "./fixtures/auth";
import { bindRun } from "./fixtures/run";
import { e2eEmail, E2E_PASSWORD } from "./env";
import { rememberAccount } from "./fixtures/accounts";
import { patchState } from "./state";
import { passwordLogin, rpcAs } from "./supabase-admin";

test.describe("test admin", () => {
  test("builds IELTS, imports SAT, controls sittings, and imports testers", async ({ page }) => {
    const state = bindRun();
    await login(page, state.tadminEmail, state.tadminPassword);

    await page.goto("/admin/tests/ielts");
    await page.getByLabel("Title").fill(state.ieltsTitle);
    await page.getByLabel("Description").fill("Short e2e IELTS sitting.");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByPlaceholder("Question id").fill("l1");
    await page.getByPlaceholder("Prompt").fill("What is the library opening time?");
    await page.getByPlaceholder("Answer").fill("7:30");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Passage title").fill("Library hours");
    await page.getByLabel("Passage", { exact: true }).fill("The library opens at 7:30 on weekdays.");
    await page.getByPlaceholder("Question id").fill("r1");
    await page.getByPlaceholder("Prompt").fill("When does the library open?");
    await page.getByPlaceholder("Answer").fill("7:30");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Task 1", { exact: true }).fill("Describe the chart.");
    await page.getByLabel("Task 2", { exact: true }).fill("Discuss both views.");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Test published.")).toBeVisible();
    const ieltsCode = ((await page.getByText(/Test code:/).innerText()).split(":")[1] || "").trim();
    expect(ieltsCode).toMatch(/^[A-Z0-9]{6,}$/);

    await page.goto("/admin/tests/sat");
    await page.getByLabel("Title").fill(state.satTitle);
    await page.getByRole("button", { name: "Load Beyond SAT example" }).click();
    await expect(page.getByText(/ebrw_m1:/)).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("SAT draft saved.")).toBeVisible();
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Test published.")).toBeVisible();
    const satCode = ((await page.getByText(/Test code:/).innerText()).split(":")[1] || "").trim();
    expect(satCode).toMatch(/^[A-Z0-9]{6,}$/);

    await page.goto("/admin/control");
    await page.getByLabel("Test").selectOption({ label: `${state.ieltsTitle} · scheduled` });
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.locator("p", { hasText: "· live ·" })).toBeVisible();
    await page.getByRole("button", { name: "locked" }).click();
    await expect(page.locator("p", { hasText: "· locked" })).toBeVisible();
    await page.getByRole("button", { name: "active" }).click();
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.locator("p", { hasText: "· paused ·" })).toBeVisible();
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.locator("p", { hasText: "· live ·" })).toBeVisible();
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.locator("p", { hasText: "· paused ·" })).toBeVisible();

    const testerEmail = e2eEmail("tester");
    rememberAccount(testerEmail);
    const csvPath = resolve("e2e/fixtures/tester-import-run.csv");
    writeFileSync(
      csvPath,
      `full_name,email,password\nE2E Tester ${state.runId},${testerEmail},${E2E_PASSWORD}\n`,
    );
    await page.goto("/admin/users/import");
    await page.getByLabel("Accountbase file").setInputFiles(csvPath);
    await page.getByRole("button", { name: "Import valid rows" }).click();
    await expect(page.getByText(/Created 1/)).toBeVisible();

    await page.goto("/admin/stats");
    await expect(page.getByRole("heading", { name: /Sitting stats/i })).toBeVisible();

    await page.goto("/admin/inbox");
    await expect(page.getByRole("heading", { name: "Access restricted" })).toBeVisible();
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: /Tester list/i })).toBeVisible();

    const session = await passwordLogin(state.tadminEmail, state.tadminPassword);
    const tutoring = await rpcAs(session.token, "admin_list_inbox", { p_filter: "all" });
    expect(tutoring.res.ok).toBeFalsy();

    patchState({
      ieltsCode,
      satCode,
      testerEmail,
      testerPassword: E2E_PASSWORD,
    });
    void readFileSync;
  });
});
