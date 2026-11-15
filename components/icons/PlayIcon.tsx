import { IconBase, type IconProps } from "./IconBase";

export function PlayIcon(props: IconProps) {
  return (
    <IconBase icon="play" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M7.5 5 18.5 12 7.5 19z" />
      <path d="M7.5 5 18.5 12 7.5 19z" />
    </IconBase>
  );
}
