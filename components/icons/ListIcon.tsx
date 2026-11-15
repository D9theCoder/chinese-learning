import { IconBase, type IconProps } from "./IconBase";

export function ListIcon(props: IconProps) {
  return (
    <IconBase icon="list" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="3" y="10" width="18" height="4" rx="2" />
      <path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20" /><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" strokeWidth="3" />
    </IconBase>
  );
}
