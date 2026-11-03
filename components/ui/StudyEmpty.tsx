import type { ComponentProps } from "react";
import { Empty } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

/** Left-aligned, borderless empty state used across the study surfaces. */
export function StudyEmpty({ className, ...props }: ComponentProps<typeof Empty>) {
  return (
    <Empty
      className={cn("study-empty block gap-0 border-0 px-0 py-7.5 text-left md:px-0 md:py-7.5", className)}
      {...props}
    />
  );
}
