import { IconBase, type IconProps } from "./IconBase";

export function SplitIcon(props: IconProps) {
  return (
    <IconBase icon="split" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="18" r="3" />
      <path d="M12 20v-7.5c0-3-3-4-5.5-6M12 12.5c0-3 3-4 5.5-6" />
      <path d="M10.5 6.5h-4v4M13.5 6.5h4v4" />
    </IconBase>
  );
}
