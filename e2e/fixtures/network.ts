import { expect, type Page } from "@playwright/test";

const KEY_MARKERS = ["answer_key", "correct_answer"];

export function watchAnswerKeyLeaks(page: Page) {
  const leaks: string[] = [];
  page.on("response", async (response) => {
    const url = response.url();
    if (!/supabase\.co|\/api\//.test(url)) return;
    const type = response.headers()["content-type"] ?? "";
    if (!type.includes("json") && !type.includes("text")) return;
    try {
      const body = await response.text();
      if (KEY_MARKERS.some((marker) => body.includes(marker)))
        leaks.push(url + " :: " + body.slice(0, 180));
    } catch {
      // Ignore bodies that cannot be read after the page closes.
    }
  });
  return {
    assertClean() {
      expect(leaks, leaks.join("\n")).toEqual([]);
    },
  };
}
