import { IconBase, type IconProps } from "./IconBase";

export function PenIcon(props: IconProps) {
  return (
    <IconBase icon="pen" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M10 13c-2.6-.5-4.6 1-4.9 3.2-.2 1.5-.7 2.3-1.6 3 3 .4 5.6-.3 7-2.1 1.2-1.5 1.1-3.3-.5-4.1z" />
      <path d="M19.5 3.5 10.5 13" />
      <path d="M9.8 13.5c-2.2-.6-4 .8-4.3 2.8" />
      <path data-part="ink" pathLength="1" d="M12.5 20.5H20" />
    </IconBase>
  );
}
