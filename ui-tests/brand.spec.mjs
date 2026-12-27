import { test, expect } from "@playwright/test";
import { fixtures } from "./fixtures.mjs";
import { mkdirSync } from "node:fs";
const screens = process.env.BRAND_SHOTS;
if (screens) mkdirSync(screens, { recursive: true });
async function capture(page, name) {
  if (screens) await page.screenshot({ path: screens + "/" + name + ".png" });
}
test("Brand assets and social metadata", async ({ page, request }) => {
  await page.goto("/");
  for (const file of [
    "favicon.svg",
    "favicon.ico",
    "apple-touch-icon.png",
    "site.webmanifest",
    "icon-192.png",
    "icon-512.png",
    "og-image.png",
  ]) {
    const res = await request.get("/" + file);
    expect(res.status(), file).toBe(200);
    expect(res.headers()["content-type"], file).toMatch(/image|json/);
  }
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/site.webmanifest",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://schoolar.javazbek80.workers.dev/og-image.png",
  );
});
for (const [role, path] of Object.entries({
  public: "/",
  login: "/login",
  register: "/register",
  signup: "/onboarding/student",
  apply: "/onboarding/tutor",
  user: "/student",
  tutor: "/tutor",
  tester: "/tester",
  master_admin: "/admin",
  padmin: "/admin",
  tadmin: "/admin",
})) {
  test("Peer + Folio " + role, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.request().resourceType() === "image" && !res.ok())
        errors.push(res.url());
    });
    await fixtures(
      page,
      ["login", "register"].includes(role) ? "public" : role,
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    const brand = page
      .locator(".schoolar-logo[data-variant=lockup]:visible")
      .first();
    await expect(brand).toHaveText("Schoolar");
    await page.evaluate(() => document.fonts.ready);
    await expect(brand.locator(".peers")).toHaveCSS(
      "fill",
      "rgb(154, 196, 75)",
    );
    await expect(brand.locator(".folio")).toHaveCSS("fill", /url/);
    await page.waitForTimeout(450);
    await capture(page, role);
    if (role === "public") {
      const footer = page.locator(".footer-wordmark .schoolar-logo");
      await footer.scrollIntoViewIfNeeded();
      await expect(footer.locator(".folio")).toHaveCSS(
        "fill",
        "rgb(255, 255, 255)",
      );
      await page.waitForTimeout(440);
      await capture(page, "footer");
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    }
    if (
      ["user", "tutor", "tester", "padmin", "tadmin", "master_admin"].includes(
        role,
      )
    ) {
      await page.getByRole("button", { name: "Collapse sidebar" }).click();
      const mark = page.locator("aside .schoolar-logo[data-variant=mark]");
      await expect(mark.getByRole("img", { name: "Schoolar" })).toBeVisible();
      await page.waitForTimeout(310);
      await capture(page, role + "-compact");
      await page.getByRole("button", { name: "Expand sidebar" }).click();
      await expect(brand).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(brand).toBeVisible();
    await page.waitForTimeout(340);
    await capture(page, role + "-mobile");
    if (role === "public") {
      await page.locator(".footer-wordmark").scrollIntoViewIfNeeded();
      await page.waitForTimeout(440);
      await capture(page, "footer-mobile");
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toEqual(0);
    expect(
      await page.evaluate(() =>
        Array.from(document.images)
          .filter((im) => im.complete && !im.naturalWidth)
          .map((im) => im.src),
      ),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
}
