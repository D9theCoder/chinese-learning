import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Bordered card shell for a lesson section, shared by the reader and search results. */
export function LessonSectionShell({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("py-7 px-6 bg-card mb-6 rounded-(--radius) [scroll-margin-top:var(--reader-toolbar-height,_0px)] md:p-8 max-[420px]:py-6 max-[420px]:px-4.5 border border-vocabulary-border leading-[1.75]", "lesson-section", className)} {...props} />;
}
