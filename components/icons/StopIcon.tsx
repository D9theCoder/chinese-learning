import { IconBase, type IconProps } from "./IconBase";

export function StopIcon(props: IconProps) {
  return (
    <IconBase icon="stop" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="6.5" y="6.5" width="11" height="11" rx="2" />
      <rect x="6.5" y="6.5" width="11" height="11" rx="2" />
    </IconBase>
  );
}
