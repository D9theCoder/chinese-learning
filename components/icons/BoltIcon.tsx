import { IconBase, type IconProps } from "./IconBase";

export function BoltIcon(props: IconProps) {
  return (
    <IconBase icon="bolt" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M13.5 3 5.5 13.5h6l-1 7.5 8-10.5h-6z" />
      <path d="M13.5 3 5.5 13.5h6l-1 7.5 8-10.5h-6z" />
    </IconBase>
  );
}
