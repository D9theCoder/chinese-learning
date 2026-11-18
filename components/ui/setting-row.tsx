import type { ReactNode } from "react";
import { cn } from "cn";

/** A Settings group: a paper sheet with a small heading and rows separated by hairlines. */
export function SettingGroup({ id, title, children, className }: { id: string; title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} data-slot="setting-group" aria-labelledby={`${id}-title`} className={cn("setting-group", className)}>
      <h2 id={`${id}-title`} className="setting-group-title">
        {title}
      </h2>
      <div className="setting-rows">{children}</div>
    </section>
  );
}

/**
 * One setting: its label and a one-line hint at the left, the control at the
 * right (below the text on narrow screens). `labelId` names the control for
 * `aria-labelledby`; `htmlFor` makes the label a real <label> for one input.
 */
export function SettingRow({
  label,
  hint,
  labelId,
  htmlFor,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  labelId?: string;
  htmlFor?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="setting-row" className={cn("setting-row", className)}>
      <div className="setting-row-text">
        {htmlFor ? (
          <label id={labelId} htmlFor={htmlFor} className="setting-row-label cursor-pointer">
            {label}
          </label>
        ) : (
          <span id={labelId} className="setting-row-label">
            {label}
          </span>
        )}
        {hint ? <p className="setting-row-hint">{hint}</p> : null}
      </div>
      {children ? <div className="setting-row-control">{children}</div> : null}
    </div>
  );
}
