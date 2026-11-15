import type { ComponentProps } from "react";
import { cn } from "cn";

/** A cinnabar seal pressed onto finished work. Decorative: the status it marks
 * is always stated in words beside it. The look lives in ui.css. */
export function Seal({ children = "完", className, ...props }: ComponentProps<"span">) {
  return (
    <span data-slot="seal" lang="zh-Hans" aria-hidden="true" className={cn("seal", className)} {...props}>
      {children}
    </span>
  );
}
