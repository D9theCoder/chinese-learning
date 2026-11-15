import type { ComponentProps } from "react";
import { CheckIcon, WarningIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "cn";

const studyAlertClass =
  "block border-0 gap-2.5 items-start py-3.5 px-4 rounded-(--radius-control) text-(length:--type-label) my-4.5 mx-0";

type Severity = "default" | "info" | "success" | "warning" | "error" | "destructive";

/** Study feedback composes the registry Alert with the app's severity states. */
export function StudyAlert({ variant = "info", role, className, children, ...props }: Omit<ComponentProps<typeof Alert>, "variant"> & { variant?: Severity }) {
  const error = variant === "error" || variant === "destructive";
  const severity = error ? "error" : variant === "default" ? "info" : variant;
  // Outcome severities carry a decorative icon; routine info stays compact.
  const Icon = severity === "success" ? CheckIcon : severity === "info" ? null : WarningIcon;
  return (
    <Alert
      variant={error ? "destructive" : "default"}
      role={role ?? (error ? "alert" : "status")}
      className={cn(cn(studyAlertClass, "study-alert"), `alert-${severity}`, Icon && "flex study-alert-iconed", className)}
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" className="w-[1rem] h-[1rem] mt-0.5" /> : null}
      <AlertDescription className="block text-inherit [font-size:inherit] study-alert-content">{children}</AlertDescription>
    </Alert>
  );
}
