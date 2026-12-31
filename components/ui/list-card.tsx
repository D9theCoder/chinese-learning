import * as React from "react";
import { cn } from "cn";

/** One ruled card in a navigable list. */
function ListCard({ started, className, ...props }: React.ComponentProps<"div"> & { started?: boolean }) {
  return (
    <div
      data-slot="list-card"
      data-started={started ? "" : undefined}
      className={cn("list-card", className)}
      {...props}
    />
  );
}

export { ListCard };
