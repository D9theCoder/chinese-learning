import { IconBase, type IconProps } from "./IconBase";

export function ComposeIcon(props: IconProps) {
  return (
    <IconBase icon="compose" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="m17.5 4 2.5 2.5-7 7-3.5.9.9-3.5z" />
      <path d="M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V13" />
      <path d="m17.5 4 2.5 2.5-7 7-3.5.9.9-3.5z" />
    </IconBase>
  );
}
