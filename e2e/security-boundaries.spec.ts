import { expect, test } from "@playwright/test";
import { login, logout } from "./fixtures/auth";
import { bindRun } from "./fixtures/run";
import { E2E_PASSWORD, requireEnv } from "./env";
import { loadE2eEnv } from "./env";

test.describe("security boundaries", () => {
  test.beforeAll(() => {
    loadE2eEnv();
    bindRun();
  });

  test("logged-out workspaces redirect to login", async ({ page }) => {
    for (const path of ["/student", "/tutor", "/tester", "/admin"]) {
      await page.goto(path);
      await page.waitForURL("**/login");
    }
  });

  test("each role is kept inside its own home", async ({ page }) => {
    const state = bindRun();
    await login(page, state.padminEmail, state.padminPassword);
    await page.goto("/student");
    await page.waitForURL("**/admin");
    await page.goto("/admin/tests");
    await expect(page.getByRole("heading", { name: "Access restricted" })).toBeVisible();
    await logout(page);

    await login(page, state.tadminEmail, state.tadminPassword);
    await page.goto("/admin/inbox");
    await expect(page.getByRole("heading", { name: "Access restricted" })).toBeVisible();
    await page.goto("/student");
    await page.waitForURL("**/admin");
    await logout(page);

    await login(page, requireEnv("E2E_MASTER_EMAIL"), requireEnv("E2E_MASTER_PASSWORD"));
    await page.goto("/admin/admins");
    await expect(page.getByRole("heading", { name: /Admin accounts/i })).toBeVisible();
    await logout(page);

    await login(page, state.tutorEmail, state.tutorPassword);
    await page.goto("/tester");
    await page.waitForURL("**/tutor");
    await page.goto("/admin");
    await page.waitForURL("**/tutor");
  });
});
