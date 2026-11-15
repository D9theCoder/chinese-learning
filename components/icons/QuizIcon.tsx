import { IconBase, type IconProps } from "./IconBase";

export function QuizIcon(props: IconProps) {
  return (
    <IconBase icon="quiz" {...props}>
      <rect fill="var(--icon-accent)" stroke="none" x="3" y="6" width="18" height="12" rx="2" />
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M8 9.5v5M5.5 12h5" />
      <path data-part="btn-a" d="M15.5 10.5h.01" strokeWidth="3.4" /><path data-part="btn-b" d="M18 13.5h.01" strokeWidth="3.4" />
    </IconBase>
  );
}
