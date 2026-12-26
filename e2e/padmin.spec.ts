import { expect, test } from "@playwright/test";
import { login } from "./fixtures/auth";
import { bindRun } from "./fixtures/run";
import { passwordLogin, rpcAs } from "./supabase-admin";

test.describe("platform admin", () => {
  test("manages tutoring users and is blocked from testing surfaces", async ({ page }) => {
    const state = bindRun();
    await login(page, state.padminEmail, state.padminPassword);
    await expect(page.getByText("Platform Admin")).toBeVisible();

    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: /Users and tutors/i })).toBeVisible();
    await page.getByLabel("Sort").selectOption("name");
    await page.getByLabel("Search").fill(state.tutorName);
    await expect(page.getByText(state.tutorEmail)).toBeVisible();
    await page.getByRole("button", { name: "View" }).first().click();
    await expect(page.getByText("Read-only · Audit logged")).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByLabel("Bio").fill("Edited by padmin e2e.");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("button", { name: "Ban" }).first().click();
    await page.getByLabel("Reason").fill("E2E ban check");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("cell", { name: "Banned" })).toBeVisible();
    await page.getByRole("button", { name: "Unban" }).first().click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByRole("cell", { name: "Active" })).toBeVisible();

    await page.goto("/admin/settings");
    await page.getByLabel("Hours").fill("24");
    await page.getByRole("button", { name: "Save cooldown" }).click();
    await expect(page.getByText("Cooldown saved.")).toBeVisible();

    for (const path of ["/admin/tests", "/admin/control", "/admin/stats"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "Access restricted" })).toBeVisible();
    }
    await page.goto("/admin/users?tab=testers");
    await expect(page.getByRole("heading", { name: /Users and tutors/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Tester list/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tester list" })).toHaveCount(0);

    const session = await passwordLogin(state.padminEmail, state.padminPassword);
    const tests = await rpcAs(session.token, "admin_publish_test", {
      p_test_id: "00000000-0000-0000-0000-000000000000",
    });
    expect(tests.res.ok).toBeFalsy();

    const importCall = await page.request.post("/api/admin/import-testers", {
      headers: { Authorization: "Bearer " + session.token },
      data: { rows: [] },
    });
    expect(importCall.status()).toBe(403);
  });
});
