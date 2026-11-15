import { IconBase, type IconProps } from "./IconBase";

export function ChevronUpIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-up" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="14.5" r="3.2" />
      <path d="m5 14.5 7-7 7 7" />
    </IconBase>
  );
}
