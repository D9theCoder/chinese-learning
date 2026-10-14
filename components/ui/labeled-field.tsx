import type { ComponentProps, ReactNode } from "react";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/** Learning-form composition; the registry Field API stays intact. */
export function LabeledField({ label, htmlFor, help, helpId, children, className, ...props }: ComponentProps<typeof Field> & {
  label: ReactNode;
  htmlFor: string;
  help?: ReactNode;
  helpId?: string;
}) {
  return (
    <Field className={cn("field", className)} {...props}>
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      {children}
      {help ? <FieldDescription id={helpId}>{help}</FieldDescription> : null}
    </Field>
  );
}
