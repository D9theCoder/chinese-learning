import type { ComponentProps } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

type Severity = "default" | "info" | "success" | "warning" | "error" | "destructive";

/** Study feedback composes the registry Alert with the app's severity states. */
export function StudyAlert({ variant = "info", role, className, children, ...props }: Omit<ComponentProps<typeof Alert>, "variant"> & { variant?: Severity }) {
  const error = variant === "error" || variant === "destructive";
  const severity = error ? "error" : variant === "default" ? "info" : variant;
  // Outcome severities carry a decorative icon; routine info stays compact.
  const Icon = severity === "success" ? Check : severity === "info" ? null : TriangleAlert;
  return (
    <Alert
      variant={error ? "destructive" : "default"}
      role={role ?? (error ? "alert" : "status")}
      className={cn("study-alert", `alert-${severity}`, Icon && "study-alert-iconed", className)}
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" className="study-alert-icon" /> : null}
      <AlertDescription className="study-alert-content">{children}</AlertDescription>
    </Alert>
  );
}
