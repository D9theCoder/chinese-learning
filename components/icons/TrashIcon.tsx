import { IconBase, type IconProps } from "./IconBase";

export function TrashIcon(props: IconProps) {
  return (
    <IconBase icon="trash" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M6.5 7.5h11l-.7 11a1.5 1.5 0 0 1-1.5 1.5H8.7a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M6.5 7.5l.7 11a1.5 1.5 0 0 0 1.5 1.5h6.6a1.5 1.5 0 0 0 1.5-1.5l.7-11" />
      <g data-part="lid"><path d="M4 6.5h16" /><path d="M9.5 6.5v-2h5v2" /></g>
    </IconBase>
  );
}
