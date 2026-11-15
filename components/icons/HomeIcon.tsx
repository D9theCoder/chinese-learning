import { IconBase, type IconProps } from "./IconBase";

export function HomeIcon(props: IconProps) {
  return (
    <IconBase icon="home" {...props}>
      <g data-part="roof">
        <path d="M12 2.5V4" />
        <path d="M2.5 10.5c3 0 7-2.5 9.5-6.5 2.5 4 6.5 6.5 9.5 6.5" />
      </g>
      <path d="M5.5 10v9.5M18.5 10v9.5" />
      <path d="M3.5 19.5h17" />
      <g data-part="door">
        <path fill="var(--icon-accent)" stroke="none" d="M9.5 19.5v-4a2.5 2.5 0 0 1 5 0v4z" />
        <path d="M9.5 19.5v-4a2.5 2.5 0 0 1 5 0v4" />
      </g>
    </IconBase>
  );
}
