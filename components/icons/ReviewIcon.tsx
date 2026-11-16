import { IconBase, type IconProps } from "./IconBase";

export function ReviewIcon(props: IconProps) {
  return (
    <IconBase icon="review" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="8" />
      <g data-part="arc"><path d="M4 12a8 8 0 1 0 2.34-5.66L4 8.5" /><path d="M4 4v4.5h4.5" /></g>
      <path d="M12 8v4l2.5 1.5" />
    </IconBase>
  );
}
