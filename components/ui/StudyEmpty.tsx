import type { ComponentProps } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Empty } from "@/components/ui/empty";
import { cn } from "cn";

/** Left-aligned, borderless empty state used across the study surfaces.
 * `mascot` shows Ge-chan above it: use it for a whole-screen empty state or an
 * error page only, never inside reading content and never twice on a screen. */
export function StudyEmpty({ className, mascot = false, children, ...props }: ComponentProps<typeof Empty> & { mascot?: boolean }) {
  return (
    <Empty
      className={cn("study-empty block gap-0 border-0 px-0 py-7.5 text-left md:px-0 md:py-7.5", className)}
      {...props}
    >
      {mascot ? <BrandMark size={72} className="study-empty-mascot mb-3" /> : null}
      {children}
    </Empty>
  );
}
