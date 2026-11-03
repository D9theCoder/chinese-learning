import type { ComponentProps, ElementType } from "react";
import { cn } from "@/lib/utils";

type LearningTranslationProps = ComponentProps<"span"> & { as?: ElementType };

/** English gloss shown beneath a learning line. */
export function LearningTranslation({ as: Tag = "span", className, ...props }: LearningTranslationProps) {
  return (
    <Tag
      data-learning-translation=""
      className={cn(
        "block mt-1 text-(length:--type-label) leading-[1.5] text-muted-foreground max-w-[72ch] [overflow-wrap:anywhere]",
        "meaning",
        className,
      )}
      {...props}
    />
  );
}
