import { IconBase, type IconProps } from "./IconBase";

export function CheckIcon(props: IconProps) {
  return (
    <IconBase icon="check" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="9.5" cy="15.5" r="4" />
      <path data-part="ink" pathLength="1" d="m5 12.5 4.5 4.5L19 7.5" />
    </IconBase>
  );
}
