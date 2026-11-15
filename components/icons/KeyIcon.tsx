import { IconBase, type IconProps } from "./IconBase";

export function KeyIcon(props: IconProps) {
  return (
    <IconBase icon="key" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="8" cy="16" r="4.5" /><circle cx="8" cy="16" r="4.5" />
      <path d="m11.2 12.8 8.3-8.3M16.5 7.5l2.5 2.5M13.5 10.5l2 2" />
    </IconBase>
  );
}
