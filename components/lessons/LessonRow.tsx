"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { ListCard } from "@/components/ui/list-card";
import { cn } from "cn";
import { prefetchPage } from "@/lib/navigation/prefetch-page";

/** Card shell shared by the lesson catalog and the appendix list on /lessons. */
export function LessonEntry({ className, ...props }: ComponentProps<typeof ListCard>) {
  return (
    <ListCard
      className={cn(
        "relative mb-3 flex items-center gap-2 [--card-pr:2px]",
        className,
      )}
      {...props}
    />
  );
}

/** The row's forward arrow: quiet until the row is hovered or focused. */
export const lessonRowArrowClass =
  "flex-none text-muted-foreground transition-colors duration-(--motion-feedback) ease-(--motion-ease-out) group-hover:text-primary group-focus-visible:text-primary";

/** Loads its lesson as soon as a finger, pointer or focus reaches the row. */
export function LessonRow({ className, href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const router = useRouter();
  const loadAhead = () => prefetchPage(router, href);
  return (
    <Link
      href={href}
      onPointerDown={loadAhead}
      onPointerEnter={loadAhead}
      onFocus={loadAhead}
      data-lesson-row=""
      data-icon-host=""
      className={cn(
        "group flex min-w-0 flex-1 items-center gap-4 border-b-0 py-5 pr-2 pl-[22px] no-underline transition-[background-color,border-color,color,opacity] duration-(--motion-feedback) ease-(--motion-ease-out)",
        className,
      )}
      {...props}
    />
  );
}
