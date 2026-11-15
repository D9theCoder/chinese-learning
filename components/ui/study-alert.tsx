import type { ComponentProps, ReactNode } from "react";
import { CheckIcon, InfoIcon, WarningIcon } from "@/components/icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "cn";

type Severity = "helper" | "default" | "info" | "success" | "warning" | "error" | "destructive";

const icons = { info: InfoIcon, success: CheckIcon, warning: WarningIcon, error: WarningIcon } as const;

/**
 * Study notices in three levels.
 * - `helper`: routine information, plain muted text with no box.
 * - `info` / `success` / `warning`: a note, a borderless tinted well with a
 *   28px icon medallion in the tone colour and an optional bold lead.
 * - `error`: the same note with a red medallion and `role="alert"`; put the
 *   recovery action inside it.
 * Tone comes from the medallion and the tint, never a full-width colour bar or
 * a side stripe.
 */
export function StudyAlert({
  variant = "info",
  role,
  title,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Alert>, "variant" | "title"> & { variant?: Severity; title?: ReactNode }) {
  if (variant === "helper") {
    return (
      <div role={role ?? "status"} data-slot="study-helper" className={cn("small muted my-3 study-helper", className)} {...props}>
        {children}
      </div>
    );
  }
  const error = variant === "error" || variant === "destructive";
  const severity = error ? "error" : variant === "default" ? "info" : variant;
  const Icon = icons[severity];
  return (
    <Alert
      variant={error ? "destructive" : "default"}
      role={role ?? (error ? "alert" : "status")}
      data-tone={severity}
      className={cn("study-alert", className)}
      {...props}
    >
      <span className="study-alert-medallion" aria-hidden="true">
        <Icon size={16} strokeWidth={2.4} />
      </span>
      <AlertDescription className="study-alert-content">
        {title ? <strong className="study-alert-title">{title}</strong> : null}
        {children}
      </AlertDescription>
    </Alert>
  );
}
