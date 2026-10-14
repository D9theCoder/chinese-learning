import type { ComponentProps } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

type Severity = "default" | "info" | "success" | "warning" | "error" | "destructive";

/** Study feedback composes the registry Alert with the app's severity states. */
export function StudyAlert({ variant = "info", role, className, children, ...props }: Omit<ComponentProps<typeof Alert>, "variant"> & { variant?: Severity }) {
  const error = variant === "error" || variant === "destructive";
  const severity = error ? "error" : variant === "default" ? "info" : variant;
  return (
    <Alert
      variant={error ? "destructive" : "default"}
      role={role ?? (error ? "alert" : "status")}
      className={cn("study-alert", `alert-${severity}`, className)}
      {...props}
    >
      <AlertDescription className="study-alert-content">{children}</AlertDescription>
    </Alert>
  );
}
