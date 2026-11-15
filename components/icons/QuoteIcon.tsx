import { IconBase, type IconProps } from "./IconBase";

export function QuoteIcon(props: IconProps) {
  return (
    <IconBase icon="quote" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M4.5 8a1.5 1.5 0 0 1 1.5-1.5h4V12H4.5z" />
      <path d="M10 6.5H6A1.5 1.5 0 0 0 4.5 8v4H10c0 2.5-1.2 4-3.5 5" />
      <path d="M19.5 6.5h-4A1.5 1.5 0 0 0 14 8v4h5.5c0 2.5-1.2 4-3.5 5" />
    </IconBase>
  );
}
