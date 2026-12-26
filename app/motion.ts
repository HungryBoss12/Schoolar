import { flushSync } from "react-dom";

export const reduceMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

// A hash change doesn't create a Next.js navigation. Capture the old viewport
// before updating the shell and scroll position together in the new one.
export function transitionView(
  type: "page-forward" | "page-back" | "tutor-results" | "auth-change",
  update: () => void,
) {
  if (
    reduceMotion() ||
    document.hidden ||
    !document.startViewTransition ||
    typeof ViewTransition === "undefined" ||
    !("types" in ViewTransition.prototype)
  ) {
    update();
    return;
  }
  const transition = document.startViewTransition({
    types: [type],
    update: () => flushSync(update),
  });
  // A quicker second navigation rejects ready even though its predecessor's
  // update callback still runs. A skipped animation needs no retry.
  void transition.ready.catch((error: unknown) => {
    if (!(error instanceof DOMException && error.name === "AbortError"))
      reportError(error);
  });
}

export function changeResults(update: () => void) {
  transitionView("tutor-results", update);
}
