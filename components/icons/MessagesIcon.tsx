import { IconBase, type IconProps } from "./IconBase";

export function MessagesIcon(props: IconProps) {
  return (
    <IconBase icon="messages" {...props}>
      <path fill="var(--icon-accent)" stroke="none" d="M9 10.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2V19l-3-2.5h-6a2 2 0 0 1-2-2z" />
      <path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9l3-2.5h2" />
      <path d="M9 10.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2V19l-3-2.5h-6a2 2 0 0 1-2-2z" />
    </IconBase>
  );
}
