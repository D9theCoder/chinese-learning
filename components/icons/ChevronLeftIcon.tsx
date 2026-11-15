import { IconBase, type IconProps } from "./IconBase";

export function ChevronLeftIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-left" {...props}>
      <path d="m14.5 5-7 7 7 7" />
    </IconBase>
  );
}
