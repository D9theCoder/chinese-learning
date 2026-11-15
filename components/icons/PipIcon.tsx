import { IconBase, type IconProps } from "./IconBase";

export function PipIcon(props: IconProps) {
  return (
    <IconBase icon="pip" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="12.5" y="12.5" width="8" height="6" rx="1.5" /><rect x="12.5" y="12.5" width="8" height="6" rx="1.5" />
      <path d="M20.5 10V7a2 2 0 0 0-2-2h-13a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2H10" />
    </IconBase>
  );
}
