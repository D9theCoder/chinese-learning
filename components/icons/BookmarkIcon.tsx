import { IconBase, type IconProps } from "./IconBase";

export function BookmarkIcon(props: IconProps) {
  return (
    <IconBase icon="bookmark" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M6.5 4.5h11a1 1 0 0 1 1 1V20L12 16 5.5 20V5.5a1 1 0 0 1 1-1z" />
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20L12 16 5.5 20V5.5a1 1 0 0 1 1-1z" />
    </IconBase>
  );
}
