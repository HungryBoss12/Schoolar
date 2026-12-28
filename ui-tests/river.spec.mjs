import { fixtures } from "./fixtures.mjs";
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

const screens = process.env.RIVER_SCREENSHOTS;
if (screens) mkdirSync(screens, { recursive: true });
const routes = {
  user: [
    "/student",
    "/student/tutors",
    "/student/tutor?id=t1",
    "/student/schedules",
    "/student/chat",
    "/student/pay?id=b1",
    "/student/profile",
  ],
  tutor: ["/tutor", "/tutor/profile", "/tutor/schedule", "/tutor/chats"],
  applicant: ["/tutor/inbox"],
  tester: [
    "/tester",
    "/tester/enter",
    "/tester/profile",
    "/tester/results?id=a",
    "/tester/exam?id=a",
    "/tester/exam?id=sat",
  ],
  master_admin: [
    "/admin",
    "/admin/users",
    "/admin/users?tab=testers",
    "/admin/users/import",
    "/admin/admins",
    "/admin/inbox",
    "/admin/control",
    "/admin/tests",
    "/admin/tests/ielts",
    "/admin/tests/sat",
    "/admin/stats",
    "/admin/settings",
    "/admin/audit",
  ],
  padmin: [
    "/admin",
    "/admin/inbox",
    "/admin/settings",
    "/admin/users",
    "/admin/tests",
  ],
  tadmin: [
    "/admin",
    "/admin/tests",
    "/admin/users",
    "/admin/stats",
    "/admin/inbox",
  ],
  signup: ["/onboarding/student"],
  apply: ["/onboarding/tutor"],
  public: ["/", "/login", "/register", "/#tutors", "/#mocks", "/#teach"],
};

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test.describe(String(width), () => {
    test.use({
      viewport: { width, height },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    for (const [kind, paths] of Object.entries(routes))
      test(kind, async ({ page }) => {
        const errors = [];
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        page.on("pageerror", (e) => errors.push(e.message));
        await fixtures(page, kind);
        for (const path of paths) {
          await page.goto(path, { waitUntil: "domcontentloaded" });
          await expect(page.locator("h1").first()).toBeVisible({
            timeout: 8000,
          });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(460);
          expect(new URL(page.url()).pathname).toBe(path.split(/[?#]/)[0]);
          await expect(page.locator("main [role=alert]:visible")).toHaveCount(
            0,
          );
          if (
            !["public", "signup", "apply"].includes(kind) &&
            !path.includes("exam")
          ) {
            await expect(
              page.locator(
                kind === "master_admin"
                  ? width === 390
                    ? ".phone"
                    : ".desktop-rail"
                  : width === 390
                    ? ".mobile-bar"
                    : "aside.rail",
              ),
            ).toBeVisible();
            const restricted =
              (kind === "padmin" && path === "/admin/tests") ||
              (kind === "tadmin" && path === "/admin/inbox");
            expect(
              (await page.locator("h1").innerText()).includes(
                "Access restricted",
              ),
            ).toBe(restricted);
          }
          // Optional local axe-core bundle for offline contrast audits.
          if (process.env.RIVER_AXE) {
            await page.addScriptTag({ path: process.env.RIVER_AXE });
            const issues = await page.evaluate(async () => {
              const results = await window.axe.run({
                runOnly: ["color-contrast"],
              });
              return results.violations.flatMap((rule) =>
                rule.nodes.map((node) => ({
                  target: node.target,
                  reason: node.failureSummary,
                })),
              );
            });
            expect.soft(issues, path).toEqual([]);
          }
          if (screens)
            await page.screenshot({
              path:
                screens +
                "/" +
                width +
                "-" +
                kind +
                (path === "/" ? "-home" : path.replace(/[^a-zA-Z0-9]+/g, "-")) +
                ".jpg",
              quality: 86,
            });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          expect.soft(overflow, path).toBe(0);
          if (path === "/admin/tests/ielts") {
            await page
              .getByRole("button", { name: "Next", exact: true })
              .click();
            await expect(page.locator("[data-direction]")).toHaveAttribute(
              "data-direction",
              "forward",
            );
            await page
              .getByRole("button", { name: "Back", exact: true })
              .click();
            await expect(page.locator("[data-direction]")).toHaveAttribute(
              "data-direction",
              "back",
            );
          }
          if (path === "/onboarding/student") {
            await page.getByText("Continue", { exact: true }).click();
            await expect(page.locator("main [role=alert]")).toBeVisible();
            await page.locator("#student-first").fill("Robin");
            await page.locator("#student-last").fill("Chen");
            await page.getByText("Continue", { exact: true }).click();
            await expect(page.locator("#student-subjects")).toBeVisible();
            await page.getByText("Back", { exact: true }).click();
            await expect(page.locator("#student-first")).toHaveValue("Robin");
          }
          if (path === "/login") {
            await page.locator("#login-email").fill("missing");
            await page.locator("#login-email").blur();
            await expect(page.locator("#help-email")).toBeVisible();
            await page.locator("#login-email").fill("person@example.org");
            await expect(page.locator("#help-email")).toBeHidden();
          }
          if (path === "/student/tutors") {
            await page.locator(".heart").first().click();
            await expect(page.locator(".heart").first()).toHaveAttribute(
              "aria-pressed",
              "true",
            );
            await page.getByText("Undo", { exact: true }).click();
            await expect(page.locator(".heart").first()).toHaveAttribute(
              "aria-pressed",
              "false",
            );
          }
          if (path === "/student/profile") {
            await page
              .getByRole("button", { name: "Save", exact: true })
              .click();
            await expect(
              page.getByRole("button", { name: "Saved", exact: true }),
            ).toBeVisible();
          }
          if (path === "/tester/enter") {
            await page.getByLabel("Test code").fill("ab-12 34cd");
            await expect(page.getByLabel("Test code")).toHaveValue("AB12 34CD");
          }
          if (path === "/admin/stats")
            await expect(
              page.getByLabel("Daily submission counts"),
            ).toBeVisible();
          if (path.endsWith("id=sat")) {
            await page.getByRole("button", { name: "Next", exact: true }).click();
            await expect(page.getByRole("button", { name: "Question 2 of 2" })).toBeVisible();
            await page.getByRole("button", { name: "Back", exact: true }).click();
            await expect(page.getByRole("button", { name: "Question 1 of 2" })).toBeVisible();
          }
          if (path === "/student") {
            const rail = width === 390 ? "dialog.drawer" : "aside.rail";
            if (width === 390) {
              await page.getByLabel("Open menu").click();
              await page.waitForTimeout(280);
              await expect(page.locator("dialog.drawer")).toBeVisible();
              if (screens)
                await page.screenshot({ path: screens + "/390-drawer.jpg" });
            }
            // Motion drives the shared pill via transforms, not CSS transitions.
            // Sample actual travel so an instant replacement cannot pass.
            if (width !== 390)
              await page.locator(rail + " .rail-links").evaluate((nav) => {
                const y = () =>
                  nav.querySelector(".metal-selection")?.getBoundingClientRect()
                    .top;
                const start = y();
                const end = nav
                  .querySelector('a[href="/student/tutors"]')
                  .getBoundingClientRect().top;
                nav.addEventListener(
                  "click",
                  () => {
                    const until = performance.now() + 2000;
                    function sample() {
                      const top = y();
                      if (top > start + 1 && top < end - 1) window.slid = true;
                      else if (performance.now() < until)
                        requestAnimationFrame(sample);
                    }
                    requestAnimationFrame(sample);
                  },
                  { once: true },
                );
              });
            await page.locator(rail + ' a[href="/student/tutors"]').click();
            await expect(page.locator(".feed-item").first()).toBeVisible();
            if (width === 390)
              await expect(page.locator("dialog.drawer")).toBeHidden();
            else
              await expect
                .poll(() => page.evaluate(() => window.slid))
                .toBe(true);
          }
          if (path === "/admin/users" && kind === "master_admin") {
            if (width === 390) await page.getByLabel("Open menu").click();
            await page
              .getByRole("link", { name: "Testers", exact: true })
              .click();
            await expect(
              page.getByRole("heading", { name: "Testers" }),
            ).toBeVisible();
            if (width === 390) await page.getByLabel("Open menu").click();
            await expect(
              page
                .getByRole("navigation", { name: "Admin" })
                .locator("[aria-current]"),
            ).toHaveAccessibleName("Testers");
          }
        }
        expect(errors).toEqual([]);
      });
  });
}
