import { IconBase, type IconProps } from "./IconBase";

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase icon="arrow-right" {...props}>
      <path d="M4.5 12h15" /><path d="m13.5 6 6 6-6 6" />
    </IconBase>
  );
}
