import { useEffect, useRef, useState, type RefObject } from "react";

// Track only the time the visitor actually sees.
export function usePreviewClock(
  root: RefObject<HTMLDivElement | null>,
  playing: boolean,
  delay: number,
  advance: () => void,
) {
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const next = useRef(advance);
  const remaining = useRef(delay);
  useEffect(() => {
    next.current = advance;
  });
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let shown = false;
    function update() {
      setReduced(motion.matches);
      setVisible(shown && !document.hidden);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        shown = entry.intersectionRatio >= 0.25;
        update();
      },
      { threshold: 0.25 },
    );
    observer.observe(root.current!);
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [root]);
  const running = playing && visible && !reduced;
  useEffect(() => {
    remaining.current = delay;
  }, [delay]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const timer = setTimeout(() => next.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(
        0,
        remaining.current - (performance.now() - start),
      );
    };
  }, [delay, running]);
  return { running, reduced, visible };
}

export function useHeroSurface(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const hero = root.current!;
    const landing = hero.closest<HTMLElement>(".landing")!;
    function scroll() {
      landing.classList.toggle("past-top", window.scrollY > 20);
    }
    window.addEventListener("scroll", scroll, { passive: true });
    scroll();
    return () => {
      landing.classList.remove("past-top");
      window.removeEventListener("scroll", scroll);
    };
  }, [root]);
}
