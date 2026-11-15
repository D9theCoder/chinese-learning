import { IconBase, type IconProps } from "./IconBase";

export function PanelIcon(props: IconProps) {
  return (
    <IconBase icon="panel" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M14.5 4.5h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-4z" />
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M14.5 4.5v15" />
    </IconBase>
  );
}
