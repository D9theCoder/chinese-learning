import { IconBase, type IconProps } from "./IconBase";

export function SearchIcon(props: IconProps) {
  return (
    <IconBase icon="search" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="10.5" cy="10.5" r="6.5" />
      <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" />
    </IconBase>
  );
}
