import { IconBase, type IconProps } from "./IconBase";

export function LoaderIcon(props: IconProps) {
  return (
    <IconBase icon="loader" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 1 0 9 9" />
    </IconBase>
  );
}
