import { IconBase, type IconProps } from "./IconBase";

export function LanguagesIcon(props: IconProps) {
  return (
    <IconBase icon="languages" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="12" y="9" width="9" height="11" rx="2" />
      <path d="M4 6.5h9M8.5 4.5v2M6 6.5c.5 3 2.5 5 5 6M12 6.5c-.5 3-3 5.5-7 7" />
      <path d="m12.5 19.5 3.5-9 3.5 9M13.8 16.5h4.4" />
    </IconBase>
  );
}
