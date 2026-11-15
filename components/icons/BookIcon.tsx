import { IconBase, type IconProps } from "./IconBase";

export function BookIcon(props: IconProps) {
  return (
    <IconBase icon="book" {...props}>
      <path fill="var(--icon-accent)" stroke="none" data-part="page" d="M12 7c1.5-1.3 4-1.7 8-1.5v12.5c-4-.2-6.5.2-8 1.5z" />
      <path d="M12 7C10.5 5.7 8 5.3 4 5.5V18c4-.2 6.5.2 8 1.5" />
      <path d="M12 7v12.5" />
      <path d="M20 5.5V18c-4-.2-6.5.2-8 1.5" />
    </IconBase>
  );
}
