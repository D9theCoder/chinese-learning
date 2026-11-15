import { IconBase, type IconProps } from "./IconBase";

export function UndoIcon(props: IconProps) {
  return (
    <IconBase icon="undo" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="14" cy="15" r="3.5" />
      <path d="M8.5 5 4.5 9l4 4" /><path d="M4.5 9h9a6 6 0 0 1 0 12H9" />
    </IconBase>
  );
}
