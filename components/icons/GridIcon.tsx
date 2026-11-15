import { IconBase, type IconProps } from "./IconBase";

export function GridIcon(props: IconProps) {
  return (
    <IconBase icon="grid" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M4 6a2 2 0 0 1 2-2h6v8H4z" />
      <rect x="4" y="4" width="16" height="16" rx="2" /><path d="M12 4v16M4 12h16" />
    </IconBase>
  );
}
