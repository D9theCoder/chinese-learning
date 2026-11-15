import { IconBase, type IconProps } from "./IconBase";

export function CloseIcon(props: IconProps) {
  return (
    <IconBase icon="close" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="4.2" />
      <path data-part="stroke-a" d="M6 6l12 12" /><path data-part="stroke-b" d="M18 6 6 18" />
    </IconBase>
  );
}
