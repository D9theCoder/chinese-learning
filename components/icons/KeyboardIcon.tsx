import { IconBase, type IconProps } from "./IconBase";

export function KeyboardIcon(props: IconProps) {
  return (
    <IconBase icon="keyboard" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="2.5" y="6" width="19" height="12" rx="2" /><rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01" strokeWidth="2.6" /><path d="M7 14.2h10" />
    </IconBase>
  );
}
