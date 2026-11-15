import { IconBase, type IconProps } from "./IconBase";

export function SquareIcon(props: IconProps) {
  return (
    <IconBase icon="square" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M4.5 12.5v5a2 2 0 0 0 2 2h5z" />
      <rect x="4.5" y="4.5" width="15" height="15" rx="2" />
    </IconBase>
  );
}
