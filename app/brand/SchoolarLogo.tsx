import { useId, type CSSProperties } from "react";
import { colors, ribbon, small, viewBox } from "./ribbon.mjs";

const sizes = { xs: 16, sm: 24, md: 32, lg: 44 };

type LogoProps = {
  variant?: "lockup" | "mark" | "wordmark";
  tone?: "auto" | "light" | "dark" | "mono";
  size?: keyof typeof sizes | number;
  word?: React.ReactNode;
  className?: string;
};

export default function SchoolarLogo({
  variant = "lockup",
  tone = "auto",
  size = "md",
  word = "Schoolar",
  className = "",
}: LogoProps) {
  const id = useId();
  const px = typeof size === "number" ? size : sizes[size];
  const optical = px <= 20;
  const { pages, peers } = optical ? small : ribbon;
  const markOnly = variant === "mark";
  return (
    <span
      className={`schoolar-logo ${className}`}
      data-tone={tone}
      data-variant={variant}
      style={{ "--logo-default": px + "px" } as CSSProperties}
    >
      {variant !== "wordmark" && (
        <svg
          viewBox={viewBox}
          width={markOnly ? px : (px * 148) / 217}
          height={px}
          role={markOnly ? "img" : undefined}
          aria-label={markOnly ? "Schoolar" : undefined}
          aria-hidden={markOnly ? undefined : true}
        >
          {!optical && (
            <defs>
              <linearGradient id={id} x2="0" y2="100%">
                <stop stopColor={colors.moss} />
                <stop offset="1" stopColor={colors.forest} />
              </linearGradient>
            </defs>
          )}
          <path
            className="folio"
            d={pages}
            fill={optical ? colors.forest : `url(#${id})`}
          />
          <path className="peers" d={peers} fill={colors.lime} />
        </svg>
      )}
      {!markOnly && word}
    </span>
  );
}
