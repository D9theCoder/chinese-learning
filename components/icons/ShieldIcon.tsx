import { IconBase, type IconProps } from "./IconBase";

export function ShieldIcon(props: IconProps) {
  return (
    <IconBase icon="shield" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="m12 3.5 7.5 3v5.5c0 4.2-3 7.3-7.5 8.5-4.5-1.2-7.5-4.3-7.5-8.5V6.5z" />
      <path d="m12 3.5 7.5 3v5.5c0 4.2-3 7.3-7.5 8.5-4.5-1.2-7.5-4.3-7.5-8.5V6.5z" />
    </IconBase>
  );
}
