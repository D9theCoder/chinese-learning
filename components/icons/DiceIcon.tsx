import { IconBase, type IconProps } from "./IconBase";

export function DiceIcon(props: IconProps) {
  return (
    <IconBase icon="dice" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="4" y="4" width="16" height="16" rx="2" /><rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="3" />
    </IconBase>
  );
}
