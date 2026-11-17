import type { ComponentProps } from "react";
import { cn } from "cn";

/** A fixed sparse field of small paper-white stars, the ground of every world screen. Deterministic, so server and browser agree. */
const stars = (() => {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 46 }, () => ({
    x: Math.round(next() * 400),
    y: Math.round(next() * 800),
    r: Math.round((0.6 + next() * 0.7) * 10) / 10,
    o: Math.round((0.3 + next() * 0.4) * 100) / 100,
  }));
})();

export function Starfield({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  return (
    <svg
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={cn("pointer-events-none fill-on-night", className)}
      {...props}
    >
      {stars.map((star, index) => (
        <circle key={index} cx={star.x} cy={star.y} r={star.r} opacity={star.o} />
      ))}
    </svg>
  );
}
