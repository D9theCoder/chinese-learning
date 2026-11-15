import { IconBase, type IconProps } from "./IconBase";

export function SkipIcon(props: IconProps) {
  return (
    <IconBase icon="skip" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M5.5 5.5 14.5 12l-9 6.5z" />
      <path d="M5.5 5.5 14.5 12l-9 6.5z" /><path d="M18.5 5v14" />
    </IconBase>
  );
}
