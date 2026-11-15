import { IconBase, type IconProps } from "./IconBase";

export function CircleIcon(props: IconProps) {
  return (
    <IconBase icon="circle" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="8.5" />
    </IconBase>
  );
}
