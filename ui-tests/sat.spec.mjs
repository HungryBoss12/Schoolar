import { test, expect } from "@playwright/test";
import { fixtures } from "./fixtures.mjs";
import { readFileSync } from "node:fs";
const modules = JSON.parse(
  readFileSync("samples/beyondsat-sample.json"),
).modules;
for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test("SAT navigation and review " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await fixtures(page, "tester");
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const section_scores = {},
      answers = {};
    for (const [key, m] of Object.entries(modules)) {
      const questions = m.questions.map((q, i) => ({
        ...q,
        options: q.options || q.choices || [],
        correct_answer: String(q.correct_answer ?? q.answer),
        is_correct: i === 0,
        stimulus: m.passages?.[0]?.stimulus,
      }));
      section_scores[key] = { correct: 1, total: questions.length, questions };
      answers[key] = {
        responses: { [questions[0].id]: questions[0].correct_answer },
        flags: { [questions[0].id]: true },
      };
    }
    let graded = true;
    await page.route("**/rpc/get_attempt_session*", async (route) => {
      const math = page.url().includes("id=math"),
        results = page.url().includes("results");
      if (!math && !results) return route.fallback();
      const key = "math_m1";
      const scores = Object.fromEntries(
        Object.entries(section_scores).map(([k, { correct, total }]) => [
          k,
          { correct, total },
        ]),
      );
      return route.fulfill({
        json: {
          attempt_id: "test",
          status: results ? "submitted" : "in_progress",
          sitting_status: "live",
          current_section_key: key,
          section_ends_at: new Date(Date.now() + 480000).toISOString(),
          test: { id: "s", type: "sat", title: "Digital SAT practice" },
          section: {
            id: key,
            section_key: key,
            payload: {
              questions: [
                {
                  id: "1",
                  kind: "short",
                  prompt: "If 4x + 7 = 35, what is the value of x?",
                },
              ],
            },
          },
          section_scores: results ? (graded ? section_scores : scores) : {},
          answers: results ? answers : {},
        },
      });
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    async function snap(name) {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      expect(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll(
              ".sat-shell,.sat-body,.sat-bottom,.sat-top,.sr-report",
            ),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
      ).toBe(true);
      if (process.env.SAT_SHOTS)
        await page.screenshot({
          path: process.env.SAT_SHOTS + "/" + name + width + ".png",
        });
    }
    await page.goto("/tester/exam?id=sat");
    await button("Hide").click();
    await button("Show").click();
    await button("Directions").click();
    await page.keyboard.press("Escape");
    await button("Annotate").click();
    await page.locator(".sat-copy").evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    await expect(page.locator(".sat-copy mark")).toBeVisible();
    await button("Clear highlights").click();
    await button("Annotate").click();
    await button("Mark for Review").click();
    await page.getByRole("radio").first().press("Space");
    await button("Answer eliminator").click();
    await page.locator(".sat-option label").first().click();
    await button("Eliminate B").click();
    await expect(button("Eliminate B")).toHaveAttribute("aria-pressed", "true");
    await snap("reading");
    if (width > 768) {
      const bar = page.getByRole("separator");
      await bar.focus();
      await page.keyboard.press("ArrowRight");
      await expect(bar).toHaveAttribute("aria-valuenow", "55");
      const r = await bar.boundingBox();
      await page.mouse.move(r.x + 4, r.y + 80);
      await page.mouse.down();
      await page.mouse.move(600, 300);
      await page.mouse.up();
      await expect(bar).toHaveAttribute("aria-valuenow", "42");
    }
    await button("Question 1 of 2").click();
    await snap("jump");
    await page.keyboard.press("Escape");
    await expect(page.locator(".sat-jump")).toHaveCount(0);
    await button("Next").click();
    await button("Review & Submit").click();
    await expect(button("Submit module")).toBeVisible();
    await page
      .getByRole("button", { name: /Question 1, answered, for review/ })
      .click();
    await expect(page.getByRole("radio").first()).toBeChecked();
    await page.goto("/tester/exam?id=math");
    await page.getByLabel("Your answer").fill("7");
    await snap("math");
    await button("Reference").click();
    await button("Close reference").click();
    await button("Calculator").click();
    await expect(page.locator("iframe")).toBeVisible();
    const desmos = page.frameLocator("iframe");
    const expression = desmos.locator(".dcg-expressionitem").first();
    await expect(expression).toBeVisible({ timeout: 18000 });
    await expression.click();
    await page.keyboard.type("y=x");
    await expect(expression).toContainText("x");
    await snap("calculator");
    await button("Minimize").click();
    await button("Restore").click();
    await button("Close calculator").click();
    await page.goto("/tester/results?id=results");
    await button("Review in test view").first().waitFor();
    await snap("results");
    await button("Flagged").click();
    await button("Review in test view").first().click();
    await expect(page.locator(".sat-reason")).toBeVisible();
    await snap("review");
    await button("Next").click();
    await expect(page.locator(".sat-tools")).toContainText("Incorrect");
    await button("Previous").click();
    await button("EBRW · Module 1").click();
    await page.locator(".sr-switch button").last().click();
    await expect(page.getByText("Math review")).toBeVisible();
    graded = false;
    await page.reload();
    await expect(page.locator(".sr-empty")).toBeVisible();
    await snap("summary");
    expect(errors).toEqual([]);
  });
}
