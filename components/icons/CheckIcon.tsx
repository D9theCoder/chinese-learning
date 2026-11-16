import { IconBase, type IconProps } from "./IconBase";

export function CheckIcon(props: IconProps) {
  return (
    <IconBase icon="check" {...props}>
      <path data-part="ink" pathLength="1" d="m5 12.5 4.5 4.5L19 7.5" />
    </IconBase>
  );
}
