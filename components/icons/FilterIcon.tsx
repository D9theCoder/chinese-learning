import { IconBase, type IconProps } from "./IconBase";

export function FilterIcon(props: IconProps) {
  return (
    <IconBase icon="filter" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" data-part="knob-a" cx="15" cy="8" r="2.4" />
      <path d="M4 8h8.6M17.4 8H20" /><circle data-part="knob-a" cx="15" cy="8" r="2.4" />
      <path d="M4 16h2.6M11.4 16H20" /><circle data-part="knob-b" cx="9" cy="16" r="2.4" />
    </IconBase>
  );
}
