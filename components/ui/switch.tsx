"use client";

import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "cn";
import { Label } from "@/components/ui/label";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative after:content-[''] after:absolute after:-inset-x-[2px] after:-inset-y-[12px] focus-visible:[outline:3px_solid_var(--focus)]! focus-visible:outline-offset-4!",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" />
    </SwitchPrimitive.Root>
  );
}

/** Toggle control with a visible label and a touch-sized activation row. */
function SwitchField({
  children,
  className,
  id,
  ...props
}: React.ComponentProps<typeof Switch> & { children: React.ReactNode }) {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;
  return (
    <Label htmlFor={controlId} className={cn("flex gap-2.5 items-center min-h-11 cursor-pointer switch-row", className)}>
      <Switch id={controlId} {...props} />
      <span>{children}</span>
    </Label>
  );
}

export { Switch, SwitchField };
