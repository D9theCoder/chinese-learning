import { IconBase, type IconProps } from "./IconBase";

export function ViewIcon(props: IconProps) {
  return (
    <IconBase icon="view" {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <g data-part="iris"><circle fill="var(--icon-accent)" stroke="none" cx="12" cy="12" r="3.2" /><path d="M12 12h.01" strokeWidth="3.4" /></g>
    </IconBase>
  );
}
