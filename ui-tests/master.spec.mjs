import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fixtures } from "./fixtures.mjs";

// Synthetic records exist only inside Playwright's isolated requests.
async function setup(page) {
  await fixtures(page, "master_admin");
  const now = Date.now();
  const when = (i) => new Date(now - i * 480000).toISOString();
  const audit = [
    "test_started",
    "admin_promoted",
    "tutor_approved",
    "code_locked",
    "test_published",
  ].map((action, i) => ({
    id: String(i),
    admin_id: "test-actor",
    target_user_id: i % 2 ? "test-user" : null,
    metadata: { test: true },
    action,
    created_at: when(i + 1),
  }));
  const queue = ["onboarding", "certificate_update", "reapply"].map(
    (submission_type, i) => ({
      id: "review-" + i,
      tutor_id: "t" + i,
      submission_type,
      full_name: "Test applicant " + (i + 1),
      subjects: [["English", "Writing", "Mathematics"][i]],
      status: "pending",
      created_at: when(i + 3),
    }),
  );
  const admins = ["padmin", "tadmin", "padmin"].map((role, i) => ({
    id: "staff-" + i,
    full_name: "Test admin " + (i + 1),
    email: "staff" + (i + 1) + "@example.invalid",
    role,
    is_banned: i === 2,
    created_at: when(i + 40),
    last_sign_in_at: when(i + 4),
  }));
  const data = {
    admin_list_audit: audit,
    admin_list_inbox: queue,
    admin_list_admins: admins,
    admin_get_inbox_item: {
      ...queue[0],
      availability: { weekly: { mon: [{ start: "09:00", end: "10:00" }] } },
      certificates: [],
      rejections: [],
      currency: "UZS",
      hourly_rate: 150000,
      contact_details: {},
      misc_details: {},
      tutor_status: "unconfirmed",
    },
    admin_dashboard: {
      users: 3,
      confirmed_tutors: 2,
      pending_inbox: queue.length,
      live_sittings: 1,
      recent_attempts: 4,
      recent_bookings: 5,
      testers: 4,
      audit,
    },
    admin_view_profile: {
      full_name: "Test account",
      subjects: [],
      booking_count: 0,
      attempt_count: 0,
    },
  };
  await page.route("**/rest/v1/rpc/admin_*", async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    if (!Object.hasOwn(data, name)) return route.fallback();
    const body = route.request().postDataJSON() || {};
    const json =
      name === "admin_list_inbox" && body.p_filter !== "all"
        ? queue.filter((x) => x.submission_type === body.p_filter)
        : data[name];
    return route.fulfill({
      json,
      headers: { "access-control-allow-origin": "*" },
    });
  });
}
const tabs = [
  "Overview",
  "Inbox",
  "Admins",
  "Users & Tutors",
  "Testers",
  "Tests",
  "Test Control",
  "Stats",
  "Settings & API",
  "Audit Logs",
];
for (const [width, height] of [
  [1440, 900],
  [820, 1080],
  [390, 844],
]) {
  test("Master workspace " + width, async ({ page }) => {
    test.setTimeout(120000);
    page.setDefaultTimeout(6000);
    await page.setViewportSize({ width, height });
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await setup(page);
    const phone = width < 1000;
    const menu = async () => {
      if (phone) await page.getByLabel("Open menu").click();
    };
    const rail = page.getByRole("navigation", { name: "Admin" });
    const shot = async (name) => {
      if (!process.env.MASTER_SHOTS) return;
      mkdirSync(process.env.MASTER_SHOTS, { recursive: true });
      await page.screenshot({
        path: process.env.MASTER_SHOTS + "/" + width + "-" + name + ".png",
      });
    };
    await page.goto("/admin");
    await expect(page.locator("h1")).toHaveText("Overview");
    await page.evaluate(() => document.fonts.ready);
    let expected;
    for (const [i, title] of tabs.entries()) {
      if (i) {
        await menu();
        await rail.getByRole("link", { name: title, exact: true }).click();
      }
      await expect(page.locator("h1")).toHaveText(title);
      await page.waitForTimeout(470);
      expect(new URL(page.url()).pathname).toBe("/admin");
      const b = await page.locator(".desk").boundingBox();
      expected ??= b;
      for (const gap of await page
        .locator(".desk>main>.panel")
        .evaluateAll((nodes) =>
          nodes.map((n) =>
            Math.abs(
              n.getBoundingClientRect().width -
                n.parentElement.getBoundingClientRect().width,
            ),
          ),
        ))
        expect.soft(gap, title).toBeLessThan(1);
      expect([b.x, b.width]).toEqual([expected.x, expected.width]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBe(0);
      const titleX = (await page.locator("h1").boundingBox()).x;
      for (const item of await page
        .locator(
          ".panel tbody tr:first-child td:first-child,.page-heading p,.panel .filters > :first-child,.metrics dt:first-of-type",
        )
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (n) =>
                !n.matches("dt") || !n.parentElement.previousElementSibling,
            )
            .map(
              (n) =>
                n.getBoundingClientRect().left +
                parseFloat(getComputedStyle(n).paddingLeft) *
                  (n.tagName === "TD"),
            ),
        ))
        expect.soft(Math.abs(item - titleX), title).toBeLessThan(2);
      await shot(title.replaceAll(" ", "-"));
      if (!i) {
        await menu();
        if (phone) {
          await page.waitForTimeout(300);
          await shot("Navigation");
        }
        const scope = page.getByRole("group", { name: "Ecosystem" });
        await scope.getByText("Testing", { exact: true }).click();
        await expect(page.locator(".metrics")).toContainText("Attempts");
        await scope.getByText("Tutoring", { exact: true }).click();
        await expect(page.locator(".metrics")).toContainText("Bookings");
        await scope.getByText("All", { exact: true }).click();
        if (phone) {
          await page
            .getByRole("button", { name: "Close", exact: true })
            .click();
          await expect(page.getByRole("dialog")).toHaveCount(0);
        } else {
          await page.getByLabel("Collapse sidebar").click();
          await page.getByLabel("Expand sidebar").click();
          await page.waitForTimeout(300);
          await page.evaluate(() => {
            const top = (selector) =>
              document.querySelector(selector).getBoundingClientRect().top;
            const from = top("nav .highlight");
            const to = top('nav [href="#inbox"]');
            window.moved = false;
            function sample() {
              const y = top("nav .highlight");
              if (y > from + 1 && y < to - 1) window.moved = true;
              if (location.hash !== "#inbox" || Math.abs(y - to) > 0.5)
                requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
          });
        }
      }
      if (title === "Inbox") {
        if (!phone)
          await expect.poll(() => page.evaluate(() => window.moved)).toBe(true);
        await page
          .getByRole("button", { name: "Onboarding", exact: true })
          .click();
        await expect(page.locator("tbody tr")).toHaveCount(1);
      }
      if (title === "Admins") {
        await page.getByRole("button", { name: "Add admin" }).click();
        await page.getByRole("button", { name: "Promote existing" }).click();
        await expect(page.getByLabel("User ID")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await page.getByPlaceholder("Search admins").fill("staff2");
        await expect(page.locator("tbody tr")).toHaveCount(1);
      }
      if (
        [
          "Inbox",
          "Admins",
          "Users & Tutors",
          "Testers",
          "Tests",
          "Test Control",
          "Audit Logs",
        ].includes(title)
      ) {
        await page.locator(".row-action").first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.waitForTimeout(300);
        await shot(title.replaceAll(" ", "-") + "-drawer");
        if (title === "Admins") {
          await page
            .getByRole("button", { name: "Revoke", exact: true })
            .click();
          await expect(page.getByRole("alertdialog")).toBeVisible();
          await page.getByRole("button", { name: "Cancel" }).click();
          await expect(page.getByRole("alertdialog")).toHaveCount(0);
        }
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }
      if (title === "Settings & API") {
        await page.getByText("Edit cooldown").click();
        await expect(page.getByRole("spinbutton")).toBeVisible();
        await page.keyboard.press("Escape");
      }
    }
    await page.goBack();
    await expect(page.locator("h1")).toHaveText("Settings & API");
    expect(errors).toEqual([]);
  });
}

test("Master scope changes use the existing RPC and cannot change self", async ({
  page,
}) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const calls = [];
  await page.route("**/rest/v1/rpc/admin_*_admin", async (route) => {
    calls.push([
      new URL(route.request().url()).pathname,
      route.request().postDataJSON(),
    ]);
    await route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/admin#admins");
  await page.getByRole("button", { name: "Add admin" }).click();
  await page.getByRole("button", { name: "Promote existing" }).click();
  await page.getByLabel("User ID").fill("person");
  await page.getByRole("button", { name: /Promote to/ }).click();
  await expect(
    page.getByText("Your master role cannot be changed."),
  ).toBeVisible();
  expect(calls).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".row-action").first().click();
  await page.getByLabel("Admin role").selectOption("tadmin");
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(page.getByText("Admin role updated.")).toBeVisible();
  expect(calls).toEqual([
    [
      "/rest/v1/rpc/admin_switch_admin",
      { p_user_id: "staff-0", p_role: "tadmin" },
    ],
  ]);
});
