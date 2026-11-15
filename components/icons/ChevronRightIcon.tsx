import { IconBase, type IconProps } from "./IconBase";

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-right" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="9.5" cy="12" r="3.2" />
      <path d="m9.5 5 7 7-7 7" />
    </IconBase>
  );
}
