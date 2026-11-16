import { IconBase, type IconProps } from "./IconBase";

export function CloseIcon(props: IconProps) {
  return (
    <IconBase icon="close" {...props}>
      <path data-part="stroke-a" d="M6 6l12 12" /><path data-part="stroke-b" d="M18 6 6 18" />
    </IconBase>
  );
}
