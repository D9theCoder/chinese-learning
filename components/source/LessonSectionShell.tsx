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
        "py-7 px-6 bg-card rounded-(--radius) [scroll-margin-top:var(--reader-toolbar-height,_0px)] md:p-8 max-[420px]:py-6 max-[420px]:px-4.5 leading-[1.75]",
        layout === "paged" ? "mb-3" : "mb-6",
        "lesson-section",
        className,
      )}
      {...props}
    />
  );
}
