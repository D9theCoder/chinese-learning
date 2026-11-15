import { IconBase, type IconProps } from "./IconBase";

export function PenIcon(props: IconProps) {
  return (
    <IconBase icon="pen" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M12.4 9.4C11.2 9.4 9.3 10.1 8 11.4C5.5 13.8 5.9 17.2 4.5 19.5C6.8 18.1 10.2 18.5 12.6 16C13.9 14.7 14.6 12.8 14.6 11.6Z" />
      <path d="M12.4 9.4C11.2 9.4 9.3 10.1 8 11.4C5.5 13.8 5.9 17.2 4.5 19.5C6.8 18.1 10.2 18.5 12.6 16C13.9 14.7 14.6 12.8 14.6 11.6Z" />
      <path d="M13.5 10.5 20 4" />
      <path data-part="ink" pathLength="1" d="M12.5 20.5H20" />
    </IconBase>
  );
}
