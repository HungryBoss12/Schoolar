import { expect, test } from "@playwright/test";
import { login } from "./fixtures/auth";
import { bindRun } from "./fixtures/run";
import { e2eEmail, E2E_PASSWORD, loadE2eEnv, requireEnv } from "./env";
import { rememberAccount } from "./fixtures/accounts";
import {
  createConfirmedUser,
  passwordLogin,
  rest,
  upsertProfile,
} from "./supabase-admin";

test.describe("master admin", () => {
  test("manages admins, enforces a single master, and hides secrets", async ({
    page,
  }) => {
    loadE2eEnv();
    const state = bindRun();
    await login(
      page,
      requireEnv("E2E_MASTER_EMAIL"),
      requireEnv("E2E_MASTER_PASSWORD"),
    );
    await expect(page.getByText("Master Admin")).toBeVisible();
    const adminNav = page.getByRole("navigation", { name: "Admin" });
    await expect(adminNav.getByRole("link", { name: "Admins" })).toBeVisible();
    await expect(adminNav.getByRole("link", { name: "Inbox" })).toBeVisible();
    await expect(adminNav.getByRole("link", { name: "Tests" })).toBeVisible();

    const createdEmail = e2eEmail("created-padmin");
    rememberAccount(createdEmail);
    await page.goto("/admin/admins");
    await page.getByRole("button", { name: "Add admin" }).click();
    await page.getByLabel("Name").fill("E2E Created Padmin");
    await page.getByLabel("Email").fill(createdEmail);
    await page.getByLabel("Password").fill(E2E_PASSWORD);
    await page.getByRole("button", { name: "Create admin" }).click();
    await expect(page.getByText("Admin account created.")).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(createdEmail)).toBeVisible();

    const promoteEmail = e2eEmail("promote-me");
    rememberAccount(promoteEmail);
    const promoteId = await createConfirmedUser(promoteEmail, E2E_PASSWORD);
    await upsertProfile({
      id: promoteId,
      role: "user",
      full_name: "E2E Promote Me",
      is_banned: false,
      onboarding_completed: true,
    });
    await page.getByRole("button", { name: "Add admin" }).click();
    await page.getByRole("button", { name: "Promote existing" }).click();
    await page.getByLabel("User ID").fill(promoteId);
    await page.getByRole("button", { name: /Promote to/ }).click();
    await expect(page.getByText("Account promoted.")).toBeVisible();

    const createdRow = page.locator("tr", { hasText: createdEmail });
    await createdRow.getByRole("button").click();
    await page.getByLabel("Admin role").selectOption("tadmin");
    await page.getByRole("button", { name: "Save role" }).click();
    await expect(createdRow.getByText("TAdmin")).toBeVisible();
    await createdRow.getByRole("button").click();
    await page.getByRole("button", { name: "Revoke" }).click();
    await page.getByRole("button", { name: "Confirm revoke" }).click();
    await expect(page.getByText(createdEmail)).toHaveCount(0);

    const secondEmail = e2eEmail("second-master");
    rememberAccount(secondEmail);
    const secondId = await createConfirmedUser(secondEmail, E2E_PASSWORD);
    const inserted = await rest("profiles", {
      method: "POST",
      body: JSON.stringify({
        id: secondId,
        role: "master_admin",
        full_name: "E2E Second Master",
        is_banned: false,
        onboarding_completed: true,
      }),
    });
    expect(inserted.res.ok).toBeFalsy();
    expect(JSON.stringify(inserted.body)).toMatch(
      /profiles_single_master_admin_idx|duplicate|unique/i,
    );

    const session = await passwordLogin(
      requireEnv("E2E_MASTER_EMAIL"),
      requireEnv("E2E_MASTER_PASSWORD"),
    );
    const status = await page.request.get("/api/admin/status", {
      headers: { Authorization: "Bearer " + session.token },
    });
    expect(status.ok()).toBeTruthy();
    const body = await status.json();
    expect(Object.keys(body).sort()).toEqual(
      [
        "clickConfigured",
        "clickMode",
        "supabaseServiceConfigured",
        "webhookUrls",
      ].sort(),
    );
    expect(typeof body.clickConfigured).toBe("boolean");
    expect(typeof body.supabaseServiceConfigured).toBe("boolean");
    const raw = JSON.stringify(body);
    expect(raw).not.toMatch(
      /service_role|SUPABASE_SERVICE_ROLE_KEY|CLICK_SECRET|sb_secret/i,
    );
    void state;
  });
});
