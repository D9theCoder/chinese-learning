import Link from "next/link";
import type { ComponentProps } from "react";
import { ListCard } from "@/components/ui/list-card";
import { cn } from "cn";

/** Card shell shared by the lesson catalog and the appendix list on /lessons. */
export function LessonEntry({ className, ...props }: ComponentProps<typeof ListCard>) {
  return (
    <ListCard
      className={cn(
        "relative mb-3 flex items-center gap-2 border-b border-border pr-2",
        className,
      )}
      {...props}
    />
  );
}

/** The row's forward arrow: quiet until the row is hovered or focused. */
export const lessonRowArrowClass =
  "flex-none text-muted-foreground transition-colors duration-(--motion-feedback) ease-(--motion-ease-out) group-hover:text-primary group-focus-visible:text-primary";

export function LessonRow({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      data-lesson-row=""
      data-icon-host=""
      className={cn(
        "group flex min-w-0 flex-1 items-center gap-4 border-b-0 py-[18px] pr-2 pb-[22px] pl-[22px] no-underline transition-[background-color,border-color,color,opacity,transform] duration-(--motion-feedback) ease-(--motion-ease-out) active:scale-[0.98]",
        className,
      )}
      {...props}
    />
  );
}
