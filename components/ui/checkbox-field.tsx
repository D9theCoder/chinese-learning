"use client";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Learning preference with a visible label and a touch-sized activation row. */
export function CheckboxField({
  children,
  className,
  id,
  ...props
}: ComponentProps<typeof Checkbox> & { children: ReactNode }) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <div className={cn("flex gap-2.5 items-center min-h-11 check-row", className)}>
      <Checkbox id={controlId} {...props} />
      <Label htmlFor={controlId}>{children}</Label>
    </div>
  );
}
