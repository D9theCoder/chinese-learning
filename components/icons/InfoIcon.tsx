import { IconBase, type IconProps } from "./IconBase";

export function InfoIcon(props: IconProps) {
  return (
    <IconBase icon="info" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" /><path d="M12 7.7h.01" strokeWidth="2.6" />
    </IconBase>
  );
}
