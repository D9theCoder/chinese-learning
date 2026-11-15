import { IconBase, type IconProps } from "./IconBase";

export function CopyIcon(props: IconProps) {
  return (
    <IconBase icon="copy" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="9" y="9" width="11" height="11" rx="2" />
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15.5 9V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2H9" />
    </IconBase>
  );
}
