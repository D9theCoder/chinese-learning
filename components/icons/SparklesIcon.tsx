import { IconBase, type IconProps } from "./IconBase";

export function SparklesIcon(props: IconProps) {
  return (
    <IconBase icon="sparkles" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M10 4.5c.5 3.5 2 5 5.5 5.5-3.5.5-5 2-5.5 5.5-.5-3.5-2-5-5.5-5.5C8 9.5 9.5 8 10 4.5z" />
      <path d="M10 4.5c.5 3.5 2 5 5.5 5.5-3.5.5-5 2-5.5 5.5-.5-3.5-2-5-5.5-5.5C8 9.5 9.5 8 10 4.5z" />
      <path d="M18 14.5v5M15.5 17h5" />
    </IconBase>
  );
}
