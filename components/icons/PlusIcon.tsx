import { IconBase, type IconProps } from "./IconBase";

export function PlusIcon(props: IconProps) {
  return (
    <IconBase icon="plus" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="4.2" />
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  );
}
