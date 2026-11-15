import { IconBase, type IconProps } from "./IconBase";

export function MicIcon(props: IconProps) {
  return (
    <IconBase icon="mic" {...props}>
      <g data-part="capsule"><rect fill="var(--icon-accent)" stroke="none" x="9" y="3" width="6" height="11" rx="3" /><rect x="9" y="3" width="6" height="11" rx="3" /></g>
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
      <path data-part="bar" d="M12 18v3" />
    </IconBase>
  );
}
