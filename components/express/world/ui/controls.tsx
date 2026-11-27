import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon } from "@/components/layout/Icon";
import { Button } from "@/components/ui/button";
import type { IconName } from "@/lib/ui/icon-name";
import { cn } from "cn";

/**
 * The raised controls of the Express world (DESIGN.md "Express world v2").
 * Anything pressable on a world screen is one of these: a 12px-cornered tile
 * with a 3px bottom edge that collapses to 1px when pressed. Colours come from
 * the world palette (the same in both app themes), never from `--world-*`.
 */
export type WorldTone = "night" | "paper" | "cinnabar" | "gold" | "boss";
export type WorldSize = "default" | "icon" | "large";

// The shared Button's rules in base.css are unlayered, so a world control that
// is a Button needs `!` on the properties they set (DESIGN.md Tailwind rules).
const base =
  "inline-flex items-center justify-center gap-2 rounded-(--radius-control)! border-x-0! border-t-0! border-b-[3px]! font-[650] no-underline " +
  "select-none transition-[border-bottom-width,transform] duration-100 active:translate-y-0.5 active:border-b-[1px]! " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow disabled:opacity-50 disabled:active:translate-y-0 disabled:active:border-b-[3px]!";
const tones: Record<WorldTone, string> = {
  night: "bg-night! text-on-night! border-night-control-edge! hover:bg-night!",
  paper: "bg-on-night! text-night-deep! border-on-night-edge! hover:bg-on-night!",
  cinnabar: "bg-cinnabar! text-on-night! border-quiz-cinnabar-deep! hover:bg-cinnabar!",
  gold: "bg-gold! text-night-deep! border-gold-deep! hover:bg-gold!",
  // The boss tile: dark red ground, 2px cinnabar line, a 5px edge.
  boss: "bg-boss-ground! text-on-night! border-x-2! border-t-2! border-x-cinnabar! border-t-cinnabar! border-b-[5px]! border-b-quiz-cinnabar-deep! active:border-b-[2px]! hover:bg-boss-ground!",
};
const sizes: Record<WorldSize, string> = {
  default: "h-auto min-h-11 px-4 text-(length:--type-label)",
  icon: "size-11 p-0",
  large: "h-auto min-h-14 px-5 text-(length:--type-body)",
};

export function worldControlClass(tone: WorldTone = "night", size: WorldSize = "default", className?: string) {
  return cn(base, tones[tone], sizes[size], className);
}

type LinkProps = Omit<ComponentProps<typeof Link>, "tone"> & { tone?: WorldTone; size?: WorldSize };
type ButtonProps = Omit<ComponentProps<"button">, "tone"> & { tone?: WorldTone; size?: WorldSize };

/**
 * A raised control that navigates. It dives deeper into the world by default
 * (`world-in`); controls that return pass `transitionTypes={["world-out"]}`.
 */
export function WorldLink({ tone, size, className, transitionTypes = ["world-in"], ...props }: LinkProps) {
  return <Link data-icon-host="" transitionTypes={transitionTypes} className={worldControlClass(tone, size, className)} {...props} />;
}

/** A raised control that acts. */
export function WorldButton({ tone, size, className, ...props }: ButtonProps) {
  // The shared press rule already shifts the face as the edge collapses; do not shift twice.
  return <Button className={worldControlClass(tone, size, cn("active:translate-y-0!", className))} {...props} />;
}

/**
 * The back control every world screen carries at its top left: a 44px raised
 * night tile with a chevron and an accessible name ("Back to Lantern Haven").
 * In a boss fight use `leave`: an X named "Leave the fight".
 */
export function WorldBackButton({
  href,
  label,
  leave = false,
  className,
  ...props
}: Omit<LinkProps, "tone" | "size" | "children" | "aria-label"> & { label: string; leave?: boolean }) {
  const icon: IconName = leave ? "close" : "previous";
  return (
    <WorldLink href={href} size="icon" aria-label={label} className={className} transitionTypes={["world-out"]} {...props}>
      <Icon name={icon} />
    </WorldLink>
  );
}
