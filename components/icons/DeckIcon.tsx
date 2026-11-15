import { IconBase, type IconProps } from "./IconBase";

export function DeckIcon(props: IconProps) {
  return (
    <IconBase icon="deck" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="4" y="10" width="16" height="10" rx="2" />
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M6.5 7h11M9 4h6" />
    </IconBase>
  );
}
