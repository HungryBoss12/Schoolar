import { expect, test } from "@playwright/test";
import {
  completeTutorOnboarding,
  login,
  logout,
  register,
} from "./fixtures/auth";
import { certPath, newStudent, newTutor } from "./fixtures/accounts";
import { completeStudentOnboarding } from "./fixtures/auth";
import { bindRun, tomorrowDate } from "./fixtures/run";
import { passwordLogin, rest, rpcAs } from "./supabase-admin";

test.describe("tutor review loop", () => {
  test("onboards, handles reject/cooldown/resend, then works after publish", async ({
    browser,
    page,
  }) => {
    const state = bindRun();
    const tutor = newTutor("applicant");
    await register(page, "Tutor", tutor.email, tutor.password);
    await completeTutorOnboarding(page, tutor.name, certPath());
    await expect(
      page.getByText("Latest submission: onboarding · pending"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit info & resend" }),
    ).toBeDisabled();

    const padmin = await browser.newPage();
    await login(padmin, state.padminEmail, state.padminPassword);
    await padmin.goto("/admin/settings");
    await padmin.getByLabel("Hours").fill("1");
    await padmin.getByRole("button", { name: "Save cooldown" }).click();
    await expect(padmin.getByText("Cooldown saved.")).toBeVisible();
    await padmin.goto("/admin/inbox");
    await padmin
      .getByRole("button", { name: new RegExp(tutor.name + " onboarding") })
      .click();
    await padmin.getByLabel("Reason").fill("Certificate scan is unreadable.");
    await padmin.getByRole("button", { name: "Reject" }).click();
    await expect(padmin.getByText("Submission rejected.")).toBeVisible();

    await page.reload();
    await expect(
      page.getByText("Certificate scan is unreadable."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit info & resend" }),
    ).toBeDisabled();
    await expect(page.getByText(/You can edit and resend in/)).toBeVisible();

    const tutorId = (await passwordLogin(tutor.email, tutor.password)).userId;
    await rest(`tutor_profiles?user_id=eq.${tutorId}`, {
      method: "PATCH",
      body: JSON.stringify({
        last_submitted_at: new Date(Date.now() - 48 * 3600000).toISOString(),
      }),
    });
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit info & resend" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Edit info & resend" }).click();
    await completeTutorOnboarding(page, tutor.name, certPath());
    await expect(
      page.getByText("Latest submission: reapply · pending"),
    ).toBeVisible();

    await padmin.goto("/admin/inbox");
    await padmin
      .getByRole("button", { name: new RegExp(tutor.name + " reapply") })
      .click();
    await padmin.getByLabel("Publish after approval").check();
    await padmin.getByRole("button", { name: "Approve" }).click();
    await expect(padmin.getByText("Submission approved.")).toBeVisible();
    await padmin.close();

    await page.goto("/tutor");
    await expect(
      page.getByRole("heading", { name: /Confirmed workspace/i }),
    ).toBeVisible();
    await expect(page.getByText("Published: yes")).toBeVisible();

    await page.goto("/tutor/schedule");
    await expect(
      page.getByRole("heading", { name: "mon", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Add slot" }).first().click();
    await expect(page.locator("input").first()).toBeVisible();
    const publishedTutor = await passwordLogin(tutor.email, tutor.password);
    await rest(`tutor_profiles?user_id=eq.${publishedTutor.userId}`, {
      method: "PATCH",
      body: JSON.stringify({
        availability: {
          weekly: {
            sun: [{ start: "10:00", end: "11:00" }],
            mon: [{ start: "10:00", end: "11:00" }],
            tue: [{ start: "10:00", end: "11:00" }],
            wed: [{ start: "10:00", end: "11:00" }],
            thu: [{ start: "10:00", end: "11:00" }],
            fri: [{ start: "10:00", end: "11:00" }],
            sat: [{ start: "10:00", end: "11:00" }],
          },
        },
      }),
    });
    await page.reload();
    await expect(page.locator("input").first()).toBeVisible();
    await page.getByRole("button", { name: "Save availability" }).click();
    await expect(page.getByText("Availability saved.")).toBeVisible();

    const student = newStudent("tutor-student");
    const studentPage = await browser.newPage();
    await register(
      studentPage,
      "User (Tutoring)",
      student.email,
      student.password,
    );
    await completeStudentOnboarding(studentPage, "E2E", "Booker");
    await studentPage.goto("/student/tutors");
    await studentPage
      .locator("section.account-card", {
        has: studentPage.getByRole("heading", {
          name: tutor.name,
          exact: true,
        }),
      })
      .getByRole("link", { name: "View profile" })
      .click();
    await studentPage.getByLabel("Choose date").fill(tomorrowDate());
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByRole("button", { name: "10:00–11:00" }).click();
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByLabel("Location").fill("Room 2");
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByRole("button", { name: "Submit request" }).click();
    await studentPage.waitForURL("**/student/schedules**");

    await page.goto("/tutor/chats");
    await page.getByRole("button", { name: "Orders" }).click();
    await page.getByRole("button", { name: "Decline" }).click();
    await expect(page.getByText("Declined")).toBeVisible();

    const student2 = newStudent("tutor-student-2");
    await logout(studentPage);
    await register(
      studentPage,
      "User (Tutoring)",
      student2.email,
      student2.password,
    );
    await completeStudentOnboarding(studentPage, "E2E", "BookerTwo");
    await studentPage.goto("/student/tutors");
    await studentPage
      .locator("section.account-card", {
        has: studentPage.getByRole("heading", {
          name: tutor.name,
          exact: true,
        }),
      })
      .getByRole("link", { name: "View profile" })
      .click();
    await studentPage.getByLabel("Choose date").fill(tomorrowDate());
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByRole("button", { name: "10:00–11:00" }).click();
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByLabel("Location").fill("Room 3");
    await studentPage.getByRole("button", { name: "Continue" }).click();
    await studentPage.getByRole("button", { name: "Submit request" }).click();
    await studentPage.waitForURL("**/student/schedules**");

    await page.goto("/tutor/chats");
    await page.getByRole("button", { name: "Accept" }).click();
    await page.getByRole("button", { name: "Chats" }).click();
    await page
      .getByRole("button", { name: /Conversation / })
      .last()
      .click();
    await page.locator("textarea").fill("Accepted. See you then.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Accepted. See you then.")).toBeVisible();

    await page.goto("/tutor/profile");
    await page
      .locator(".certificate-row", { hasText: "approved" })
      .getByRole("button", { name: "Edit" })
      .click();
    await page
      .getByLabel("Certificate title")
      .fill("E2E Teaching Certificate edited");
    await page.getByRole("button", { name: "Save title" }).click();
    await expect(
      page.getByText("E2E Teaching Certificate edited"),
    ).toBeVisible();
    await page.getByLabel("Title").fill("Second certificate");
    await page.locator('input[type="file"]').setInputFiles(certPath());
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByText("Second certificate")).toBeVisible();

    await page.goto("/tester");
    await page.waitForURL("**/tutor");
    const session = await passwordLogin(tutor.email, tutor.password);
    const blocked = await rpcAs(session.token, "enter_test_by_code", {
      p_code: "ABCDEFGH",
    });
    expect(blocked.res.ok).toBeFalsy();
    await studentPage.close();
  });
});
