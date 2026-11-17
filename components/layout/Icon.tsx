import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BoltIcon,
  BookIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  FilterIcon,
  GrammarIcon,
  HomeIcon,
  PenIcon,
  QuizIcon,
  ReviewIcon,
  SearchIcon,
  SettingsIcon,
  WordListIcon,
  type IconProps,
} from "@/components/icons";
import type { IconName } from "@/lib/ui/icon-name";
const icons = {
  home: HomeIcon,
  book: BookIcon,
  pen: PenIcon,
  review: ReviewIcon,
  settings: SettingsIcon,
  arrow: ArrowRightIcon,
  back: ArrowLeftIcon,
  close: CloseIcon,
  search: SearchIcon,
  filters: FilterIcon,
  previous: ChevronLeftIcon,
  next: ChevronRightIcon,
  express: BoltIcon,
  quiz: QuizIcon,
  wordlist: WordListIcon,
  grammar: GrammarIcon,
} satisfies Record<IconName, unknown>;
/** The icon names this module can draw; tests assert it matches IconName. */
export const iconNames = Object.keys(icons) as IconName[];
/** One size and stroke policy; color is inherited from the control. */
export function Icon({ name, size = 22, ...props }: IconProps & { name: IconName }) {
  const Glyph = icons[name];
  return <Glyph size={size} {...props} />;
}
