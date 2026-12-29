export const easeOutQuint = [0.22, 1, 0.36, 1] as const;
export const springSnappy = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.8,
} as const;
export const springTactile = {
  type: "spring",
  stiffness: 500,
  damping: 30,
} as const;
export const reduceMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export const viewMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.18, ease: easeOutQuint },
};
