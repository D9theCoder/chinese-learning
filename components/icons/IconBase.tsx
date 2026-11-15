import type { ReactNode, SVGProps } from "react";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref" | "children"> & {
  /** Pixel size of the square icon; defaults to the 22px navigation size. */
  size?: number | string;
};

type IconBaseProps = IconProps & {
  /** Stable key the icon stylesheet uses to find this drawing's gesture. */
  icon: string;
  children: ReactNode;
};

/**
 * Shared shell for the owned icon set: a 24px grid, 2px round strokes in
 * currentColor, hidden from assistive tech unless the caller labels it.
 * Content sits in a `body` part so a host control can animate the whole glyph;
 * drawings mark any smaller moving piece with their own `data-part`.
 */
export function IconBase({ size = 22, icon, children, strokeWidth = 2, ...props }: IconBaseProps) {
  const labelled = Boolean(props["aria-label"] || props["aria-labelledby"]);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      data-icon={icon}
      {...props}
    >
      <g data-part="body">{children}</g>
    </svg>
  );
}
