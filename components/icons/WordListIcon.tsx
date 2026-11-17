import { IconBase, type IconProps } from "./IconBase";

export function WordListIcon(props: IconProps) {
  return (
    <IconBase icon="word-list" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="3" y="10" width="18" height="9.5" rx="2" />
      <rect x="3" y="10" width="18" height="9.5" rx="2" />
      <path d="M12 10v9.5" />
      <path data-part="tones" d="M5.5 5h4M14.8 6.2l3.4-2.4" />
    </IconBase>
  );
}
