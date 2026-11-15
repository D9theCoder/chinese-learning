import { IconBase, type IconProps } from "./IconBase";

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase icon="arrow-right" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="6.5" cy="12" r="3.2" />
      <path d="M4.5 12h15" /><path d="m13.5 6 6 6-6 6" />
    </IconBase>
  );
}
