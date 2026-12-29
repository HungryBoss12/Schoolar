import { test, expect } from "@playwright/test";
import { fixtures } from "./fixtures.mjs";
for (const [width, height] of [
  [1440, 900],
  [768, 1024],
  [390, 844],
]) {
  test.describe("Cadence " + width, () => {
    test.use({
      viewport: { width, height },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    const capture = async (page, name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(640);
      expect
        .soft(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
          name,
        )
        .toBe(0);
      if (process.env.CADENCE)
        await page.screenshot({
          path: process.env.CADENCE + "/" + name + width + ".png",
        });
    };
    test("Public navigation and reduced motion", async ({ page }) => {
      await fixtures(page, "public");
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      // Isolated response to exercise multiple subject buttons even on an empty installation.
      await page.route("**/api/state", async (route) => {
        const response = await route.fetch();
        const state = await response.json();
        state.tutors = ["English", "Physics"].map((subject, i) => ({
          id: i + 1,
          name: "Test profile " + i,
          subject,
          hours: "9",
          rate: 1,
          bio: "",
          certificate: "",
        }));
        await route.fulfill({ response, json: state });
      });
      await page.addInitScript(() => {
        window.animations = [];
        document.addEventListener("animationstart", (e) =>
          window.animations.push(e.animationName),
        );
      });
      await page.goto("/");
      await expect
        .poll(() =>
          page.evaluate(() => window.animations.includes("river-sweep")),
        )
        .toBe(true);
      await page.waitForTimeout(1100);
      await capture(page, "home");
      await page.evaluate(() =>
        window.scrollTo({ top: 90, behavior: "instant" }),
      );
      await expect(page.locator(".site-logo > span")).toHaveCSS("opacity", "0");
      await page.locator(".promise-actions .mint").click();
      await expect(page.locator("main.tutors")).toBeVisible();
      await capture(page, "tutors");
      await page.locator(".picks button").last().click();
      await expect(
        page.locator(".picks button:last-child .metal-selection"),
      ).toBeVisible();
      await expect(page.locator(".cards article")).toHaveCount(1);
      await page.locator(".saved-filter").click();
      await expect(page.locator(".saved-filter")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      if (width <= 920) await page.locator("header .mobile").click();
      await page
        .getByRole("button", { name: "Mock tests", exact: true })
        .first()
        .click();
      await page.locator(".mock-switch button").last().click();
      await expect(page.locator(".mock-order li")).toHaveText([
        "EBRW M1",
        "EBRW M2",
        "Math M1",
        "Math M2",
      ]);
      await capture(page, "mocks");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(page.locator(".site-logo > span")).toHaveCSS("opacity", "1");
      for (const name of ["teach", "account", "home"]) {
        await page.goto("/#" + name);
        await expect(page.locator("main." + name)).toHaveCSS("opacity", "1");
        await capture(page, name + "-quiet");
      }
      await expect(page.locator(".promise .sweep")).toHaveCSS(
        "animation-name",
        "none",
      );
      await expect(page.locator(".promise .sweep")).toHaveCSS("opacity", "1");
      expect(errors).toEqual([]);
    });
    for (const [kind, url] of Object.entries({
      user: "student",
      tester: "tester",
      tutor: "tutor",
      padmin: "admin",
      tadmin: "admin",
      master_admin: "admin",
    })) {
      test(kind, async ({ page }) => {
        const errors = [];
        page.on("pageerror", (err) => errors.push(err.message));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(msg.text());
        });
        await fixtures(page, kind);
        await page.goto("/" + url);
        const metrics = page.locator(".admin-kpis,.mr .metrics").first();
        await expect(metrics).toBeVisible();
        await capture(page, kind);
        const sizes = await metrics
          .locator("strong,dd")
          .evaluateAll((els) =>
            els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
          );
        expect.soft(sizes[0]).toBeGreaterThan(sizes[1]);
        if (kind === "tutor") {
          await page.goto("/tutor/chats");
          await page.locator(".tab-row button").last().click();
          await expect(
            page.locator(".tab-row button:last-child .metal-selection"),
          ).toBeVisible();
        }
        if (kind === "user" && width === 390) {
          await page.getByLabel("Open menu").click();
          const drawer = page.locator("dialog.drawer");
          await expect(drawer).toBeVisible();
          await expect
            .poll(async () => Math.abs((await drawer.boundingBox()).x))
            .toBeLessThan(1);
          await page.keyboard.press("Escape");
          await expect(drawer).toBeHidden();
        }
        if (kind === "master_admin") {
          if (width < 1000) await page.getByLabel("Open menu").click();
          await page
            .locator(".master-rail:visible .segments button")
            .last()
            .click();
          await expect(page.locator(".metrics")).toContainText("Live sittings");
        }
        if (kind === "tester") {
          for (const id of ["sat", "a"]) {
            await page.goto("/tester/exam?id=" + id);
            await expect(
              page.locator(".sat-option,.exam-question").first(),
            ).toBeVisible();
            await capture(page, id);
            expect(
              await page
                .locator(".exam-area")
                .evaluate(
                  (root) => root.getAnimations({ subtree: true }).length,
                ),
            ).toBe(0);
          }
        }
        expect(errors).toEqual([]);
      });
    }
  });
}
