import { expect, type Page } from "@playwright/test";
import { confirmEmail, createConfirmedUser } from "../supabase-admin";

export function watchPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByRole("heading", { name: "Log in" }).waitFor();
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
}

export async function register(
  page: Page,
  role: "Tutor" | "User (Tutoring)",
  email: string,
  password: string,
) {
  await page.goto("/register");
  await page.getByRole("heading", { name: "Who is this?" }).waitFor();
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.locator("#register-email").fill(email);
  await page.locator("#register-password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  const notice = page.getByText("Check your email to confirm the account, then continue.");
  const rateLimit = page.getByText("email rate limit exceeded");
  const leftRegister = page
    .waitForURL((url) => !url.pathname.startsWith("/register"), { timeout: 8_000 })
    .then(() => "session" as const);
  const needsConfirm = notice.waitFor({ timeout: 8_000 }).then(() => "confirm" as const);
  const limited = rateLimit.waitFor({ timeout: 8_000 }).then(() => "limit" as const);
  const outcome = await Promise.race([leftRegister, needsConfirm, limited]).catch(
    () => "confirm" as const,
  );
  if (outcome === "session") return;
  if (outcome === "limit") {
    await createConfirmedUser(email, password);
    await login(page, email, password);
    return;
  }
  await confirmEmail(email);
  await login(page, email, password);
}

export async function completeStudentOnboarding(page: Page, name: string, surname: string) {
  await expect(page.getByRole("heading", { name: "Set up your profile" })).toBeVisible();
  await page.locator("#student-first").fill(name);
  await page.locator("#student-last").fill(surname);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#student-subjects").fill("Mathematics");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#student-bio").fill("E2E student profile.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await page.waitForURL((url) => url.pathname === "/student");
}

export async function completeTutorOnboarding(page: Page, name: string, certPath: string) {
  await expect(page.getByRole("heading", { name: /tutor profile/i })).toBeVisible();
  await page.locator("#tutor-name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#tutor-subjects").fill("Mathematics");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#tutor-bio").fill("E2E tutor biography.");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#cert-title-0").fill("E2E Teaching Certificate");
  await page.locator('input[type="file"]').last().setInputFiles(certPath);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#tutor-rate").fill("150000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#tutor-availability").fill("Weekdays after 16:00");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#tutor-contact").fill("Telegram e2e tutor");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await Promise.race([
    page.waitForURL((url) => url.pathname === "/tutor/inbox"),
    page.locator("p[role=alert]").waitFor({ timeout: 20_000 }).then(async () => {
      throw new Error(await page.locator("p[role=alert]").innerText());
    }),
  ]);
}

export async function logout(page: Page) {
  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
}
