import { IconBase, type IconProps } from "./IconBase";

export function GrammarIcon(props: IconProps) {
  return (
    <IconBase icon="grammar" {...props}>
      <path d="M3 14.5h3.5V17a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2.5H21" />
      <g data-part="tile">
        <rect fill="var(--icon-accent)" stroke="none" x="9" y="4.5" width="6" height="6" rx="2" />
        <rect x="9" y="4.5" width="6" height="6" rx="2" />
      </g>
    </IconBase>
  );
}
