import { IconBase, type IconProps } from "./IconBase";

export function ArrowLeftIcon(props: IconProps) {
  return (
    <IconBase icon="arrow-left" {...props}>
      <path d="M19.5 12h-15" /><path d="m10.5 6-6 6 6 6" />
    </IconBase>
  );
}
