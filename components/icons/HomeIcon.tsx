import { IconBase, type IconProps } from "./IconBase";

export function HomeIcon(props: IconProps) {
  return (
    <IconBase icon="home" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" data-part="door" x="9.5" y="13" width="5" height="6.5" />
      <path d="M3.5 11.5 12 4l8.5 7.5" />
      <path d="M5.5 10v9.5h13V10" />
    </IconBase>
  );
}
