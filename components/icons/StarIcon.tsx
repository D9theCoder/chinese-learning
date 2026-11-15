import { IconBase, type IconProps } from "./IconBase";

export function StarIcon(props: IconProps) {
  return (
    <IconBase icon="star" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
      <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
      <path data-part="glint" d="M20 2.5v3M18.5 4h3" />
    </IconBase>
  );
}
