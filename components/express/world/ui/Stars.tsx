import { cn } from "cn";
import { MAX_STARS } from "@/lib/express/world/stars";

export const STAR_PATH = "M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z";

/**
 * One to three gold stars out of three: a filled star is earned, an outlined
 * one is not, so the count never depends on colour. Decorative; callers say
 * the count in words (the stop's accessible name, the result line).
 */
export function Stars({ earned, size = 14, className }: { earned: number; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" data-stars={earned} className={cn("inline-flex gap-0.5 text-gold", className)}>
      {Array.from({ length: MAX_STARS }, (_, index) => (
        <svg key={index} width={size} height={size} viewBox="0 0 24 24" className={cn(index >= earned && "opacity-70")}>
          <path d={STAR_PATH} fill={index < earned ? "currentColor" : "none"} stroke="currentColor" strokeWidth={index < earned ? 0 : 1.6} strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}
