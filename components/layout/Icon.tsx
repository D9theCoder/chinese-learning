import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  House,
  PencilLine,
  Search,
  Settings,
  X,
  type LucideProps,
} from "lucide-react";
export type IconName =
  | "home"
  | "book"
  | "pen"
  | "review"
  | "download"
  | "settings"
  | "arrow"
  | "close"
  | "search"
  | "check"
  | "previous"
  | "next";
const icons = {
  home: House,
  book: BookOpen,
  pen: PencilLine,
  review: History,
  download: Download,
  settings: Settings,
  arrow: ArrowRight,
  close: X,
  search: Search,
  check: Check,
  previous: ChevronLeft,
  next: ChevronRight,
} satisfies Record<IconName, unknown>;
/** One size and stroke policy; color is inherited from the control. */
export function Icon({
  name,
  size = 22,
  ...props
}: Omit<LucideProps, "ref"> & { name: IconName }) {
  const Glyph = icons[name];
  return <Glyph size={size} strokeWidth={2} aria-hidden="true" {...props} />;
}
