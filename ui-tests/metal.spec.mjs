import { test, expect } from "@playwright/test";
import { fixtures } from "./fixtures.mjs";

async function expectBevel(shell, inner) {
  const radii = await shell.evaluate((outer, selector) => {
    const rim = getComputedStyle(outer);
    const child = getComputedStyle(outer.querySelector(selector));
    return [
      parseFloat(rim.borderBottomLeftRadius),
      parseFloat(rim.paddingLeft) + parseFloat(child.borderBottomLeftRadius),
    ];
  }, inner);
  expect(radii[0]).toBeGreaterThan(0);
  expect(radii[0]).toEqual(radii[1]);
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test.describe(`Metal surfaces at ${width}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: width === 390,
      isMobile: width === 390,
    });
    test("preview controls, section geometry and navigation", async ({
      page,
    }) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await fixtures(page, "public");
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const stage = page.locator(".try-stage");
      await stage.getByLabel("Pause preview").click();
      await expectBevel(stage, ".demo-sheet");
      await expectBevel(page.locator(".demo-modes"), ".metal-selection");
      const action = page.locator(".promise-actions .mint");
      const [px, py] = await action.evaluate((el) =>
        [
          getComputedStyle(el).paddingInlineStart,
          getComputedStyle(el).paddingTop,
        ].map(parseFloat),
      );
      expect(px).toBeCloseTo(2 * py);
      if (width === 1440) {
        await stage.hover({ position: { x: 29, y: 50 } });
        await expect
          .poll(() =>
            stage.evaluate((el) =>
              parseFloat(el.style.getPropertyValue("--mx")),
            ),
          )
          .toBeCloseTo(29, 0);
        await page.emulateMedia({ reducedMotion: "reduce" });
        await expect(stage.getByLabel("Reset sample preview")).toBeVisible();
        await expect
          .poll(() => stage.evaluate((el) => el.style.getPropertyValue("--mx")))
          .toBe("");
        await page.emulateMedia({ reducedMotion: "no-preference" });
      }
      for (const path of ["home", "tutors", "mocks"]) {
        if (path !== "home") await page.goto("/#" + path);
        await expect(page.locator("main." + path)).toBeVisible();
        await page.waitForTimeout(400);
        if (path === "home") {
          const box = await stage.boundingBox();
          expect(
            (await page.locator(".scroll-paper").boundingBox()).y,
          ).toBeGreaterThan(box.y + box.height);
        } else if (width === 1440)
          await expectBevel(page.locator(".banner-art"), "img");
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        ).toBe(0);
      }
      expect(errors).toEqual([]);
    });
    test("admin rail, switcher and individual icon motion", async ({
      page,
    }) => {
      await fixtures(page, "master_admin");
      await page.goto("/admin");
      await expect(page.locator("h1")).toHaveText("Overview");
      if (width === 390) await page.getByLabel("Open menu").click();
      const rail = page.locator(".master-rail:visible");
      await expectBevel(rail.locator(".segments"), ".thumb");
      if (width === 1440) {
        const outer = await page
          .locator(".desktop-rail")
          .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
        const inset = await rail.evaluate(
          (el) => getComputedStyle(el).paddingLeft,
        );
        const active = await rail
          .locator(".highlight")
          .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
        expect(parseFloat(outer)).toBe(parseFloat(inset) + parseFloat(active));
        const animations = new Set();
        for (const link of await rail.locator("nav a").all()) {
          await link.hover();
          animations.add(
            await link
              .locator("svg")
              .evaluate((el) => getComputedStyle(el).animationName),
          );
        }
        expect(animations.has("none")).toBe(false);
        expect(animations.size).toBe(10);
      }
    });
  });
}

test("Master Admin limits hover motion to section icons", async ({ page }) => {
  await page.setViewportSize({ width: 566, height: 853 });
  await fixtures(page, "master_admin");
  await page.goto("/admin");
  async function expectStill(control) {
    await control.hover();
    expect(
      await control.evaluate((node) =>
        node
          .getAnimations({ subtree: true })
          .map((a) => a.animationName ?? a.transitionProperty),
      ),
    ).toEqual([]);
  }
  await expectStill(page.getByLabel("Refresh overview"));
  const menu = page.getByLabel("Open menu");
  await expectStill(menu);
  await menu.click();
  const drawer = page.getByRole("dialog");
  await expectStill(drawer.getByLabel("Close"));
  await expectStill(drawer.getByText("Tutoring", { exact: true }));
  await expectStill(drawer.locator(".session button"));
  const settings = drawer.locator('nav a[href="#settings"]');
  await settings.hover();
  await expect(settings.locator("svg")).toHaveCSS("animation-name", "mr-gear");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(settings.locator("svg")).toHaveCSS("animation-name", "none");
});
