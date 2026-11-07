import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  History,
  House,
  PencilLine,
  Search,
  Settings,
  SlidersHorizontal,
  X,
  Zap,
  type LucideProps,
} from "lucide-react";
import type { IconName } from "@/lib/ui/icon-name";
const icons = {
  home: House,
  book: BookOpen,
  pen: PencilLine,
  review: History,
  settings: Settings,
  arrow: ArrowRight,
  back: ArrowLeft,
  close: X,
  search: Search,
  filters: SlidersHorizontal,
  previous: ChevronLeft,
  next: ChevronRight,
  express: Zap,
  quiz: Gamepad2,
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
