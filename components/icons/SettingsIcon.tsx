import { IconBase, type IconProps } from "./IconBase";

export function SettingsIcon(props: IconProps) {
  return (
    <IconBase icon="settings" {...props}>
      <g data-part="gear">
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="6.2" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 18.2v3.2M12 2.6v3.2M17.4 15.1l2.8 1.6M3.8 7.3l2.8 1.6M17.4 8.9l2.8-1.6M3.8 16.7l2.8-1.6" />
      </g>
    </IconBase>
  );
}
