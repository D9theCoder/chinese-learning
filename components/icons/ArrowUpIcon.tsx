import { IconBase, type IconProps } from "./IconBase";

export function ArrowUpIcon(props: IconProps) {
  return (
    <IconBase icon="arrow-up" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="17.5" r="3.2" />
      <path d="M12 19.5v-15" /><path d="m6 10.5 6-6 6 6" />
    </IconBase>
  );
}
