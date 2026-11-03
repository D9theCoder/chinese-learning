import * as React from "react";
import { cn } from "cn";

type ListCardProps = React.ComponentProps<"div"> & {
  /** Teal edge for items the learner has started. */
  started?: boolean;
};

/** A bordered row-card for navigable lists; links inside lean toward the tap. */
function ListCard({ started, className, ...props }: ListCardProps) {
  return <div data-slot="list-card" data-started={started ? "" : undefined} className={cn("list-card", className)} {...props} />;
}

export { ListCard };
