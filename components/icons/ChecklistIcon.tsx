import { IconBase, type IconProps } from "./IconBase";

export function ChecklistIcon(props: IconProps) {
  return (
    <IconBase icon="checklist" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="3" y="3.5" width="6" height="6" rx="2" />
      <path d="m3.5 6.5 1.5 1.5 3-3.5M3.5 16l1.5 1.5 3-3.5" /><path d="M12 6.5h8.5M12 16h8.5" />
    </IconBase>
  );
}
