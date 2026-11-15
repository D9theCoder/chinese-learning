import { IconBase, type IconProps } from "./IconBase";

export function CircleDashedIcon(props: IconProps) {
  return (
    <IconBase icon="circle-dashed" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="8.5" strokeDasharray="3.2 3.2" />
    </IconBase>
  );
}
