import { IconBase, type IconProps } from "./IconBase";

export function ReviewIcon(props: IconProps) {
  return (
    <IconBase icon="review" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="5.5" />
      <g data-part="arc"><path d="M4.5 9.5A8 8 0 1 1 4 12" /><path d="M4 5v4.5h4.5" /></g>
      <path d="M12 8.5V12l2.5 1.5" />
    </IconBase>
  );
}
