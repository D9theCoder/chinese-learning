import * as React from "react";
import { cn } from "cn";

type NightPanelProps<T extends React.ElementType> = {
  as?: T;
} & Omit<React.ComponentPropsWithoutRef<T>, "as">;

/** Deep-teal hero surface with lantern-gold accents; the look lives in ui.css. */
function NightPanel<T extends React.ElementType = "section">({ as, className, ...props }: NightPanelProps<T>) {
  const Comp = (as ?? "section") as React.ElementType;
  return <Comp data-slot="night-panel" className={cn("night-panel", className)} {...props} />;
}

export { NightPanel };
