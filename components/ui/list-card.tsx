import * as React from "react";
import { cn } from "cn";

export type CardArea = "lessons" | "review" | "quiz" | "writing" | "saved";

type ListCardProps = React.ComponentProps<"div"> & {
  /** Teal edge for items the learner has started. */
  started?: boolean;
  /** Area identity token for accent rule and corner tint. */
  area?: CardArea;
};

/** A bordered row-card for navigable lists; links inside lean toward the tap. */
function ListCard({ started, area = "lessons", className, ...props }: ListCardProps) {
  return (
    <div
      data-slot="list-card"
      data-started={started ? "" : undefined}
      data-area={area}
      className={cn("list-card", className)}
      {...props}
    />
  );
}

export { ListCard };
