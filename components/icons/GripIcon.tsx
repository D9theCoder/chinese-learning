import { IconBase, type IconProps } from "./IconBase";

export function GripIcon(props: IconProps) {
  return (
    <IconBase icon="grip" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="5" y="6" width="14" height="12" rx="3" />
      <path d="M8.5 9.5h.01M12 9.5h.01M15.5 9.5h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01" strokeWidth="2.8" />
    </IconBase>
  );
}
