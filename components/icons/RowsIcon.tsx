import { IconBase, type IconProps } from "./IconBase";

export function RowsIcon(props: IconProps) {
  return (
    <IconBase icon="rows" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="4" y="9.5" width="16" height="5" />
      <rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 9.5h16M4 14.5h16" />
    </IconBase>
  );
}
