import { IconBase, type IconProps } from "./IconBase";

export function RefreshIcon(props: IconProps) {
  return (
    <IconBase icon="refresh" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="3.5" />
      <path d="M19.5 12A7.5 7.5 0 1 0 6.5 6.9L4.5 9" /><path d="M4.5 4.5V9H9" />
      <path d="M4.5 12a7.5 7.5 0 1 0 13 5.1l2-2.1" /><path d="M19.5 19.5V15H15" />
    </IconBase>
  );
}
