import { IconBase, type IconProps } from "./IconBase";

export function WarningIcon(props: IconProps) {
  return (
    <IconBase icon="warning" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M12 4 3.5 19.5h17z" />
      <path d="M12 4 3.5 19.5h17z" />
      <path d="M12 10v4.5" /><path d="M12 17.2h.01" strokeWidth="2.6" />
    </IconBase>
  );
}
