import { IconBase, type IconProps } from "./IconBase";

export function FlameIcon(props: IconProps) {
  return (
    <IconBase icon="flame" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M12 20a2.5 2.5 0 0 1-2.5-2.5c0-1.5 1.2-2 2.5-3.8 1.3 1.8 2.5 2.3 2.5 3.8A2.5 2.5 0 0 1 12 20z" />
      <path d="M12 3.5c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.2 1 2 1.8 2.3C10 9 10.5 5.5 12 3.5z" />
    </IconBase>
  );
}
