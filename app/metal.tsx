"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect } from "react";

export function Selection({ id }: { id: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className="metal-selection"
      layoutId={id}
      initial={false}
      transition={
        reduced
          ? { duration: 0 }
          : { type: "spring", stiffness: 420, damping: 34 }
      }
    />
  );
}

// One delegated listener also covers portals and dynamically mounted workspaces.
// Only the currently lit surface is written, at most once per frame.
export function Reflections() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const hover = matchMedia("(any-hover: hover)");
    let frame = 0;
    let lit: HTMLElement | null = null;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (lit) {
        lit.style.removeProperty("--mx");
        lit.style.removeProperty("--my");
        lit = null;
      }
    }
    function reflect(event: PointerEvent) {
      if (reduce.matches || !hover.matches || event.pointerType === "touch")
        return;
      const surface =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(
              ".try-stage, .banner-art, .spotlight, .admin-kpi, .mr .metrics, .teach-banner, .card, .exam-guide",
            )
          : null;
      if (surface !== lit) clear();
      if (!surface) return;
      lit = surface;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty("--mx", event.clientX - rect.left + "px");
        surface.style.setProperty("--my", event.clientY - rect.top + "px");
      });
    }
    function press(event: PointerEvent) {
      if (
        reduce.matches ||
        event.button !== 0 ||
        !(event.target instanceof Element)
      )
        return;
      const button = event.target.closest<HTMLElement>(
        ".btn, .demo-options button, .demo-toggle, .saved-filter, .picks button",
      );
      if (
        !button ||
        button.matches(":disabled") ||
        button.closest(".exam-area, .mr")
      )
        return;
      const box = button.getBoundingClientRect();
      const x = event.clientX - box.left,
        y = event.clientY - box.top;
      const sheen = document.createElement("span");
      sheen.className = "press-light";
      sheen.setAttribute("aria-hidden", "true");
      sheen.style.background = `radial-gradient(circle at ${x}px ${y}px, #fff9, transparent 65%)`;
      button.append(sheen);
      const animation = sheen.animate([{ opacity: 0.78 }, { opacity: 0 }], {
        duration: 240,
        easing: "ease-out",
      });
      animation.onfinish = animation.oncancel = () => sheen.remove();
    }
    document.addEventListener("pointermove", reflect, { passive: true });
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointerleave", clear);
    reduce.addEventListener("change", clear);
    return () => {
      clear();
      document.removeEventListener("pointermove", reflect);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerleave", clear);
      reduce.removeEventListener("change", clear);
    };
  }, []);
  return null;
}
