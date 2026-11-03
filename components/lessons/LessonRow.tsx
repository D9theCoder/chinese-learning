import Link from "next/link";
import type { ComponentProps } from "react";
import { ListCard } from "@/components/ui/list-card";
import { cn } from "@/lib/utils";

/** Card shell shared by the lesson catalog and the appendix list on /lessons. */
export function LessonEntry({ className, ...props }: ComponentProps<typeof ListCard>) {
  return (
    <ListCard
      className={cn(
        "relative mb-3 flex items-center gap-2 border-b border-border pr-2 [&_.zh]:[overflow-wrap:anywhere]",
        className,
      )}
      {...props}
    />
  );
}

export function LessonRow({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      data-lesson-row=""
      className={cn(
        "group flex min-w-0 flex-1 items-center gap-4 border-b-0 py-[18px] pr-2 pb-[22px] pl-[22px] no-underline transition-[background-color,border-color,color,opacity,transform] duration-(--motion-feedback) ease-(--motion-ease-out) active:scale-[0.98] [&_.zh]:m-0 [&_.zh]:text-(length:--type-chinese-compact) [&_.zh]:font-medium [&_.zh]:text-primary hover:[&_.zh]:text-writing-ink [&>svg]:flex-none [&>svg]:text-muted-foreground [&>svg]:transition-colors [&>svg]:duration-(--motion-feedback) [&>svg]:ease-(--motion-ease-out) hover:[&>svg]:text-primary focus-visible:[&>svg]:text-primary",
        className,
      )}
      {...props}
    />
  );
}
