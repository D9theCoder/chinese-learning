import { IconBase, type IconProps } from "./IconBase";

export function ChevronUpIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-up" {...props}>
      <path d="m5 14.5 7-7 7 7" />
    </IconBase>
  );
}
