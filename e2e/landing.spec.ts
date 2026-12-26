import { expect, test } from "@playwright/test";
import { watchPageErrors } from "./fixtures/auth";

async function assertLanding(page: import("@playwright/test").Page) {
  const errors = watchPageErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Peer tutors/i })).toBeVisible();
  await expect(page.getByText("IELTS and SAT mocks.")).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Find a tutor" })).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Become a tutor" })).toBeVisible();
  await expect(page.locator(".promise-actions").getByRole("button", { name: "Enter a mock code" })).toBeVisible();
  await page.getByRole("button", { name: "Tutoring", exact: true }).click();
  await expect(page.getByRole("button", { name: "Tutoring", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "IELTS", exact: true }).click();
  await expect(page.getByRole("group", { name: "Sample IELTS sections" }).getByRole("button", { name: "Listening" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Sample IELTS sections" }).getByRole("button", { name: "Reading" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Sample IELTS sections" }).getByRole("button", { name: "Writing" })).toBeVisible();
  await page.getByRole("button", { name: "SAT", exact: true }).click();
  await expect(page.getByRole("group", { name: "Sample SAT modules" }).getByRole("button", { name: "EBRW M1" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Sample SAT modules" }).getByRole("button", { name: "Math M2" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/IELTS Speaking/i);
  expect(body).not.toMatch(/Band 8\.5/i);
  expect(body).not.toMatch(/Demo profiles and reviews/i);
  expect(body).not.toMatch(/Amina Karimova/);
  await expect(page.locator(".rating")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
}

test.describe("public landing", () => {
  test("desktop hero is honest and overflow-free", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertLanding(page);
  });

  test("mobile hero is honest and overflow-free", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await assertLanding(page);
  });

  test("reduced motion stops the preview cycle", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Reset sample preview" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause preview" })).toHaveCount(0);
    const animated = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll("*")];
      return nodes.some((node) => {
        const style = getComputedStyle(node);
        return style.animationName !== "none" && style.animationDuration !== "0s";
      });
    });
    expect(animated).toBeFalsy();
  });
});
