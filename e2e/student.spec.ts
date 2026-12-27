import { expect, test } from "@playwright/test";
import {
  completeStudentOnboarding,
  login,
  logout,
  register,
} from "./fixtures/auth";
import { newStudent } from "./fixtures/accounts";
import { bindRun, tomorrowDate } from "./fixtures/run";
import { passwordLogin, rpcAs } from "./supabase-admin";

test.describe("student tutoring", () => {
  test("registers, books, pays, chats, and is blocked from mocks", async ({
    browser,
    page,
  }) => {
    const state = bindRun();
    const student = newStudent("student");
    const rival = newStudent("student-rival");

    await register(page, "User (Tutoring)", student.email, student.password);
    await completeStudentOnboarding(page, "E2E", "Student");
    await expect(
      page.getByRole("heading", { name: /Tutoring workspace/i }),
    ).toBeVisible();

    await page.goto("/student/tutors");
    await expect(
      page.getByRole("heading", { name: /Find a tutor/i }),
    ).toBeVisible();
    await page.getByLabel("Sort").selectOption("name");
    await expect(
      page.getByRole("heading", { name: state.tutorName }),
    ).toBeVisible();
    await page.getByRole("link", { name: "View profile" }).first().click();
    await page.getByRole("button", { name: "Like" }).click();
    await expect(page.getByRole("button", { name: "Unlike" })).toBeVisible();

    const date = tomorrowDate();
    await page.getByLabel("Choose date").fill(date);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "10:00–11:00" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Location").fill("Library");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Submit request" }).click();
    await page.waitForURL("**/student/schedules**");
    await expect(page.getByText("Pending tutor")).toBeVisible();

    const rivalPage = await browser.newPage();
    await register(rivalPage, "User (Tutoring)", rival.email, rival.password);
    await completeStudentOnboarding(rivalPage, "E2E", "Rival");
    await rivalPage.goto("/student/tutor?id=" + state.tutorId);
    await expect(
      rivalPage.getByRole("heading", { name: state.tutorName }),
    ).toBeVisible();
    await rivalPage.getByLabel("Choose date").fill(date);
    await rivalPage.getByRole("button", { name: "Continue" }).click();
    await rivalPage.getByRole("button", { name: "10:00–11:00" }).click();
    await rivalPage.getByRole("button", { name: "Continue" }).click();
    await rivalPage.getByLabel("Location").fill("Library");
    await rivalPage.getByRole("button", { name: "Continue" }).click();
    await rivalPage.getByRole("button", { name: "Submit request" }).click();
    await expect(rivalPage.locator("p[role=alert]")).toContainText(
      "This time is no longer available.",
    );
    await rivalPage.close();

    const tutorPage = await browser.newPage();
    await login(tutorPage, state.tutorEmail, state.tutorPassword);
    await tutorPage.goto("/tutor/chats");
    await expect(
      tutorPage.getByRole("button", { name: "Accept" }).first(),
    ).toBeVisible();
    await tutorPage.getByRole("button", { name: "Accept" }).first().click();
    await expect(tutorPage.getByText("Accepted")).toBeVisible();
    await tutorPage.close();

    await page.goto("/student");
    await expect(page.getByRole("link", { name: "Pay" })).toBeVisible();
    await page.getByRole("link", { name: "Pay" }).click();
    await expect(
      page.getByRole("heading", { name: /Payment step/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Via Click" })).toBeVisible();
    await page.getByRole("button", { name: "Via Click" }).click();
    await page.waitForURL("**/student/schedules");
    await expect(page.getByText("Confirmed")).toBeVisible();

    await page.goto("/student/chat");
    await page.getByRole("button", { name: /Conversation / }).click();
    await page.locator("textarea").fill("See you at the library.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("See you at the library.")).toBeVisible();

    await page.goto("/student/schedules");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Cancelled")).toBeVisible();

    await page.goto("/student/tutor?id=" + state.tutorId);
    await page.getByLabel("Choose date").fill(date);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "14:00–15:00" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Location").fill("Library");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Submit request" }).click();
    await page.waitForURL("**/student/schedules**");

    const tutorAgain = await browser.newPage();
    await login(tutorAgain, state.tutorEmail, state.tutorPassword);
    await tutorAgain.goto("/tutor/chats");
    await expect(
      tutorAgain.getByRole("button", { name: "Accept" }).first(),
    ).toBeVisible();
    await tutorAgain.getByRole("button", { name: "Accept" }).first().click();
    await expect(tutorAgain.getByText("Accepted")).toBeVisible();
    await tutorAgain.close();

    await page.goto("/student");
    await expect(page.getByRole("link", { name: "Pay" })).toBeVisible();
    await page.getByRole("link", { name: "Pay" }).click();
    await expect(
      page.getByRole("heading", { name: /Payment step/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Via other" })).toBeVisible();
    await page.getByRole("button", { name: "Via other" }).click();
    await page.waitForURL("**/student/schedules");
    await expect(page.getByText("Pay directly (unpaid)")).toBeVisible();

    await page.getByRole("button", { name: "Reschedule" }).click();
    await page.getByLabel("New start time").fill(date + "T10:00");
    await page.getByRole("button", { name: "Request change" }).click();
    await expect(page.getByText("Pending tutor")).toBeVisible();

    await page.goto("/student/profile");
    await page.getByLabel("Bio").fill("Updated e2e student bio.");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Profile saved.")).toBeVisible();

    await page.goto("/tester");
    await page.waitForURL("**/student");
    await page.goto("/tester/enter");
    await page.waitForURL("**/student");

    const session = await passwordLogin(student.email, student.password);
    const blocked = await rpcAs(session.token, "enter_test_by_code", {
      p_code: "ABCDEFGH",
    });
    expect(blocked.res.ok).toBeFalsy();

    await page.goto("/student/schedules");
    await page.getByRole("button", { name: "Cancel" }).first().click();
    await expect(page.getByText("Cancelled").first()).toBeVisible();
    await logout(page);
  });
});
