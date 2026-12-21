import { useEffect, useRef, useState, type RefObject } from "react";

// Track only the time the visitor actually sees. Pausing also freezes the CSS cursor.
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
    const observer = new IntersectionObserver(([entry]) => {
      shown = entry.isIntersecting;
      update();
    });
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
    const nav = landing.querySelector("nav")!;
    const guide = nav.querySelector<HTMLElement>(".nav-guide")!;
    const home = nav.querySelector("button")!;
    function track(el: HTMLElement) {
      guide.style.transform =
        "translateX(" + el.offsetLeft + "px) scaleX(" + el.offsetWidth + ")";
    }
    function move(e: Event) {
      if (e.target instanceof HTMLButtonElement) track(e.target);
    }
    function reset() {
      track(home);
    }
    function scroll() {
      landing.classList.toggle("past-top", window.scrollY > 20);
    }
    const resize = new ResizeObserver(reset);
    resize.observe(nav);
    resize.observe(home);
    nav.addEventListener("pointerover", move);
    nav.addEventListener("focusin", move);
    nav.addEventListener("pointerleave", reset);
    nav.addEventListener("focusout", reset);
    window.addEventListener("scroll", scroll, { passive: true });
    scroll();
    return () => {
      landing.classList.remove("past-top");
      resize.disconnect();
      nav.removeEventListener("pointerover", move);
      nav.removeEventListener("focusin", move);
      nav.removeEventListener("pointerleave", reset);
      nav.removeEventListener("focusout", reset);
      window.removeEventListener("scroll", scroll);
    };
  }, [root]);
}

// Damped second-order response, normalized to the element's half-width and half-height.
export function useDepth(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const hero = root.current!;
    const fine = matchMedia(
      "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
    );
    const surfaces = hero.querySelectorAll<HTMLElement>(
      ".try-stage,.promise-actions button",
    );
    const cleanups = Array.from(surfaces, (el) => {
      let x = 0,
        y = 0,
        vx = 0,
        vy = 0,
        toX = 0,
        toY = 0,
        id = 0,
        last = 0;
      function tick(now: number) {
        const dt = Math.min((now - last) / 1000, 1 / 30);
        last = now;
        vx += ((toX - x) * 310 - vx * 27) * dt;
        vy += ((toY - y) * 310 - vy * 27) * dt;
        x += vx * dt;
        y += vy * dt;
        const settled =
          Math.abs(x - toX) + Math.abs(y - toY) + Math.abs(vx) + Math.abs(vy) <
          0.002;
        if (settled) {
          x = toX;
          y = toY;
          vx = vy = 0;
        }
        el.style.setProperty("--mx", String(x));
        el.style.setProperty("--my", String(y));
        id = settled ? 0 : requestAnimationFrame(tick);
      }
      function start() {
        if (!id) {
          last = performance.now();
          id = requestAnimationFrame(tick);
        }
      }
      function follow(e: PointerEvent) {
        if (!fine.matches || e.pointerType === "touch") return;
        const rect = el.getBoundingClientRect();
        const norm = (n: number) => Math.max(-1, Math.min(1, 2 * n - 1));
        toX = norm((e.clientX - rect.left) / rect.width);
        toY = norm((e.clientY - rect.top) / rect.height);
        start();
      }
      function clear() {
        toX = toY = 0;
        start();
      }
      el.addEventListener("pointermove", follow);
      el.addEventListener("pointerleave", clear);
      fine.addEventListener("change", clear);
      return () => {
        cancelAnimationFrame(id);
        el.removeEventListener("pointermove", follow);
        el.removeEventListener("pointerleave", clear);
        fine.removeEventListener("change", clear);
      };
    });
    return () => cleanups.forEach((clean) => clean());
  }, [root]);
}
