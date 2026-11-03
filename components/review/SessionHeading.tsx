import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function SessionHeading({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex justify-between items-center flex-wrap gap-3 max-md:items-start", "session-heading", className)} {...props} />;
}

export function StudyFilterRow({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid [grid-template-columns:repeat(auto-fit,_minmax(min(100%,_220px),_1fr))] gap-4 my-4.5", "study-filter-row", className)} {...props} />;
}
