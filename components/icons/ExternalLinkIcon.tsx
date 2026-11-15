import { IconBase, type IconProps } from "./IconBase";

export function ExternalLinkIcon(props: IconProps) {
  return (
    <IconBase icon="external-link" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="5" y="9.5" width="9" height="9" rx="2" />
      <path d="M10.5 5H6.5a2 2 0 0 0-2 2v10.5a2 2 0 0 0 2 2H17a2 2 0 0 0 2-2V13.5" />
      <g data-part="arrow"><path d="M13.5 4.5h6v6" /><path d="m19.5 4.5-8 8" /></g>
    </IconBase>
  );
}
