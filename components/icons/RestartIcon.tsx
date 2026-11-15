import { IconBase, type IconProps } from "./IconBase";

export function RestartIcon(props: IconProps) {
  return (
    <IconBase icon="restart" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="3.5" />
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" /><path d="M4.5 4.5V9H9" />
    </IconBase>
  );
}
