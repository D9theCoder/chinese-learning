import { IconBase, type IconProps } from "./IconBase";

export function CircleCheckIcon(props: IconProps) {
  return (
    <IconBase icon="circle-check" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="9" />
      <path data-part="ink" pathLength="1" d="m8 12.5 3 3 5-6" />
    </IconBase>
  );
}
