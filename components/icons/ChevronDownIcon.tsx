import { IconBase, type IconProps } from "./IconBase";

export function ChevronDownIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-down" {...props}>
      <path d="m5 9.5 7 7 7-7" />
    </IconBase>
  );
}
