import { IconBase, type IconProps } from "./IconBase";

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconBase icon="chevron-right" {...props}>
      <path d="m9.5 5 7 7-7 7" />
    </IconBase>
  );
}
