import { IconBase, type IconProps } from "./IconBase";

export function ChevronDownIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-down" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="9.5" r="3.2" />
      <path d="m5 9.5 7 7 7-7" />
    </IconBase>
  );
}
