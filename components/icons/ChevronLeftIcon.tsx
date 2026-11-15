import { IconBase, type IconProps } from "./IconBase";

export function ChevronLeftIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-left" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="14.5" cy="12" r="3.2" />
      <path d="m14.5 5-7 7 7 7" />
    </IconBase>
  );
}
