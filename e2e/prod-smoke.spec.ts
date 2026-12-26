import { expect, test, type Page } from "@playwright/test";
import { watchPageErrors } from "./fixtures/auth";

function watchFailedAssets(page: Page) {
  const failed: string[] = [];
  page.on("response", (response) => {
    const url = response.url();
    if (!url.startsWith("https://schoolar.javazbek80.workers.dev")) return;
    if (response.status() >= 400) failed.push(response.status() + " " + url);
  });
  return failed;
}

async function assertLanding(page: Page) {
  const errors = watchPageErrors(page);
  const failed = watchFailedAssets(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Peer tutors/i })).toBeVisible();
  await expect(page.getByText("IELTS and SAT mocks.")).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Find a tutor" })).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Become a tutor" })).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Enter a mock code" })).toBeVisible();
  await page.getByRole("button", { name: "IELTS", exact: true }).click();
  await expect(page.getByRole("group", { name: "Sample IELTS sections" })).toBeVisible();
  await page.getByRole("button", { name: "SAT", exact: true }).click();
  await expect(page.getByRole("group", { name: "Sample SAT modules" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(failed, failed.join("\n")).toEqual([]);
}

test.describe("production smoke", () => {
  test("desktop landing is clean", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertLanding(page);
  });

  test("mobile landing is clean", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await assertLanding(page);
  });

  test("public auth screens load and admin APIs reject anonymous callers", async ({ page, request }) => {
    const errors = watchPageErrors(page);
    const failed = watchFailedAssets(page);
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(page.locator("#login-email")).toBeVisible();
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Who is this?" })).toBeVisible();
    const favicon = await request.get("/favicon.ico");
    expect(favicon.status()).toBe(200);

    const status = await request.get("/api/admin/status");
    expect([401, 403]).toContain(status.status());
    expect(await status.text()).not.toMatch(/clickMode|service_role|password/i);

    const imported = await request.post("/api/admin/import-testers", { data: { rows: [] } });
    expect([401, 403]).toContain(imported.status());
    expect(await imported.text()).not.toMatch(/credentialsCsv|password/i);

    const created = await request.post("/api/admin/create-admin", {
      data: { email: "nobody@example.com", role: "padmin" },
    });
    expect([401, 403]).toContain(created.status());
    expect(await created.text()).not.toMatch(/password/i);

    const supabasePing = await page.evaluate(async () => {
      const response = await fetch("https://fzlawmxazlqcbmwvuzpm.supabase.co/auth/v1/settings", {
        headers: { apikey: "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n" },
      });
      return response.status;
    });
    expect(supabasePing).toBe(200);
    expect(failed, failed.join("\n")).toEqual([]);
    expect(errors.filter((item) => !/status of 401/.test(item)), errors.join("\n")).toEqual([]);
  });
});
