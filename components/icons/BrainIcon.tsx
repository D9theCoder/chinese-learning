import { IconBase, type IconProps } from "./IconBase";

export function BrainIcon(props: IconProps) {
  return (
    <IconBase icon="brain" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M12 5.5A3 3 0 0 0 6.5 7a3.2 3.2 0 0 0-1.5 5.2 3.2 3.2 0 0 0 1.5 5.1 3 3 0 0 0 5.5 1.2z" />
      <path d="M12 5.5A3 3 0 0 0 6.5 7a3.2 3.2 0 0 0-1.5 5.2 3.2 3.2 0 0 0 1.5 5.1 3 3 0 0 0 5.5 1.2z" />
      <path d="M12 5.5A3 3 0 0 1 17.5 7a3.2 3.2 0 0 1 1.5 5.2 3.2 3.2 0 0 1-1.5 5.1 3 3 0 0 1-5.5 1.2z" />
      <path d="M9 11.5h3M15 11.5h-3" />
    </IconBase>
  );
}
