import { IconBase, type IconProps } from "./IconBase";

export function ImagePlusIcon(props: IconProps) {
  return (
    <IconBase icon="image-plus" {...props}>
      <circle fill="var(--icon-accent)" stroke="none" cx="9" cy="9.5" r="2.2" />
      <path d="M12.5 4.5h-6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6" />
      <path d="m4.5 16.5 4-4 3 3 2-2 2 2" /><path d="M18 3v5.5M15.2 5.8h5.6" />
    </IconBase>
  );
}
