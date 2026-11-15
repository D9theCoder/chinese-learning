import type { ComponentProps } from "react";
import type { ReaderLayout } from "@/lib/storage/preferences";
import { cn } from "cn";

export function LessonSectionShell({
  className,
  layout = "full",
  ...props
}: ComponentProps<"section"> & { layout?: ReaderLayout }) {
  return (
    <section
      data-layout={layout}
      className={cn(
        layout === "paged"
          ? "p-0 bg-transparent border-0 rounded-none mb-4 [scroll-margin-top:var(--reader-toolbar-height,_0px)] leading-[1.75]"
          : "py-7 px-6 bg-card mb-6 rounded-(--radius) [scroll-margin-top:var(--reader-toolbar-height,_0px)] md:p-8 max-[420px]:py-6 max-[420px]:px-4.5 border border-vocabulary-border leading-[1.75]",
        "lesson-section",
        className,
      )}
      {...props}
    />
  );
}
