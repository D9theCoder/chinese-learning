import { IconBase, type IconProps } from "./IconBase";

export function SpeakerIcon(props: IconProps) {
  return (
    <IconBase icon="speaker" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M4 9.5h3l4.5-3.5v12L7 14.5H4z" />
      <path d="M4 9.5h3l4.5-3.5v12L7 14.5H4z" />
      <path data-part="wave-1" d="M15 9.5a3.5 3.5 0 0 1 0 5" /><path data-part="wave-2" d="M17.8 6.8a7 7 0 0 1 0 10.4" />
    </IconBase>
  );
}
