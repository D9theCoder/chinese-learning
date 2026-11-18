import { IconBase, type IconProps } from "./IconBase";

const GEAR_PATH =
  "M9.78 5.89 L10.24 2.97 L13.76 2.97 L14.22 5.89 A6.5 6.5 0 0 1 16.18 7.02 L18.94 5.96 L20.7 9 L18.4 10.87 A6.5 6.5 0 0 1 18.4 13.13 L20.7 15 L18.94 18.04 L16.18 16.98 A6.5 6.5 0 0 1 14.22 18.11 L13.76 21.03 L10.24 21.03 L9.78 18.11 A6.5 6.5 0 0 1 7.82 16.98 L5.06 18.04 L3.3 15 L5.6 13.13 A6.5 6.5 0 0 1 5.6 10.87 L3.3 9 L5.06 5.96 L7.82 7.02 A6.5 6.5 0 0 1 9.78 5.89 Z";

export function SettingsIcon(props: IconProps) {
  return (
    <IconBase icon="settings" {...props}>
      <g data-part="gear">
        <path
          fill="var(--icon-accent)"
          stroke="none"
          fillRule="evenodd"
          d={`${GEAR_PATH} M14.7 12a2.7 2.7 0 1 0-5.4 0 2.7 2.7 0 1 0 5.4 0z`}
        />
        <path d={GEAR_PATH} />
        <circle cx="12" cy="12" r="2.7" />
      </g>
    </IconBase>
  );
}
