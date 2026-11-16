import { IconBase, type IconProps } from "./IconBase";

export function BookIcon(props: IconProps) {
  return (
    <IconBase icon="book" {...props}>
      <path d="M12 7.5C10.5 6.2 8 5.8 4 6v12.5c4-.2 6.5.2 8 1.5" />
      <path d="M16.5 6H20v12.5c-4-.2-6.5.2-8 1.5" />
      <path d="M12 7.5V20" />
      <path data-part="under" d="M12 7.5c1.5-1.1 3-1.4 4.5-1.5" />
      <g data-part="page">
        <path fill="var(--icon-accent)" stroke="none" d="M12 7.5c1-1.8 2.5-3 4.5-3.5v10.5c-2 .5-3.5 1.7-4.5 3.5z" />
        <path d="M12 7.5c1-1.8 2.5-3 4.5-3.5v10.5c-2 .5-3.5 1.7-4.5 3.5" />
      </g>
    </IconBase>
  );
}
