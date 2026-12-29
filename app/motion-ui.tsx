"use client";
import {
  MotionConfig,
  motion,
  useSpring,
  useTransform,
  useScroll,
  easeInOut,
} from "motion/react";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { reduceMotion, springSnappy } from "./motion";
import SchoolarLogo from "./brand/SchoolarLogo";

function subscribe(change: () => void) {
  const query = matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

// Respond to a preference change even when it happens after hydration.
export function useQuiet() {
  return useSyncExternalStore(subscribe, reduceMotion, () => true);
}
export function MotionRoot({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function Headline({
  children,
  accent = false,
}: {
  children: ReactNode;
  accent?: boolean;
}) {
  const [seen, show] = useState(false);
  return (
    <motion.span
      className="line-clip"
      viewport={{ once: true, amount: 0.4 }}
      onViewportEnter={() => show(true)}
      data-shown={seen}
    >
      <span className={accent ? "line-rise sweep" : "line-rise"}>
        {children}
      </span>
    </motion.span>
  );
}

export function ScrollBrand({
  size = 38,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const quiet = useQuiet();
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [0, 64], [1, 0], { ease: easeInOut });
  const x = useTransform(scrollY, [0, 64], [0, -8], { ease: easeInOut });
  const y = useTransform(scrollY, [0, 64], [0, -3], { ease: easeInOut });
  return (
    <motion.span className="scroll-brand" style={quiet ? { y: 0 } : { y }}>
      <SchoolarLogo
        tone="light"
        size={size}
        className={className}
        word={
          <motion.span style={quiet ? { opacity: 1, x: 0 } : { opacity, x }}>
            Schoolar
          </motion.span>
        }
      />
    </motion.span>
  );
}

function useReading(target: number) {
  const quiet = useQuiet();
  const current = useSpring(0, { ...springSnappy, damping: 38 });
  useEffect(() => {
    if (quiet) current.jump(target);
    else current.set(target);
  }, [current, target, quiet]);
  return { current, quiet };
}
export function Count({
  value,
  grouped = false,
}: {
  value: number;
  grouped?: boolean;
}) {
  const format = (n: number) =>
    grouped ? n.toLocaleString("en-US") : String(n);
  const { current, quiet } = useReading(value);
  const display = useTransform(current, (n) => format(Math.round(n)));
  return (
    <motion.span
      className="reading"
      style={{ minWidth: format(value).length + "ch" }}
      aria-label={format(value)}
    >
      {quiet ? format(value) : display}
    </motion.span>
  );
}
export function Fill({
  fraction,
  inline = false,
}: {
  fraction: number;
  inline?: boolean;
}) {
  const { current, quiet } = useReading(fraction);
  const scaleX = useTransform(current, (n) => Math.max(0, Math.min(1, n)));
  const Bar = inline ? motion.span : motion.div;
  return <Bar style={{ originX: 0, scaleX: quiet ? fraction : scaleX }} />;
}
