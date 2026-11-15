import { IconBase, type IconProps } from "./IconBase";

export function DownloadIcon(props: IconProps) {
  return (
    <IconBase icon="download" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="4" y="15" width="16" height="5" rx="2" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      <g data-part="arrow"><path d="M12 4v10" /><path d="m7.5 9.5 4.5 4.5 4.5-4.5" /></g>
    </IconBase>
  );
}
