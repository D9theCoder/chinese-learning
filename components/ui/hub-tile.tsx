import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NightPanel } from "@/components/ui/night-panel";

type HubTileProps = {
  href: string;
  title: string;
  description: React.ReactNode;
  detail?: string;
  icon: React.ReactNode;
  /** Decorative Chinese label and its pinyin; the link is named by `title`. */
  mark: string;
  pinyin: string;
  featured?: boolean;
  /** Lights the mark gold when something here is waiting for the learner. */
  attention?: boolean;
  className?: string;
};

/** One door into a section: bilingual mark, title, a line of use, optional coverage. */
function HubTile({ href, title, description, detail, icon, mark, pinyin, featured = false, attention = false, className }: HubTileProps) {
  const body = (
    <>
      <span className="hub-mark" aria-hidden="true">
        <span className="hub-mark-zh" lang="zh-Hans">{mark}</span>
        <span className="hub-mark-pinyin">{pinyin}</span>
      </span>
      <span className="hub-title"><span className="hub-icon">{icon}</span>{title}<ChevronRight className="hub-chevron" aria-hidden="true" /></span>
      <span className="hub-description">{description}</span>
      {detail ? <span className="hub-detail">{detail}</span> : null}
    </>
  );
  const shared = { href, className: ["hub-tile", className].filter(Boolean).join(" "), "data-attention": attention ? "" : undefined };
  return featured
    ? <NightPanel as={Link} {...shared} data-featured="">{body}</NightPanel>
    : <Link {...shared}>{body}</Link>;
}

export { HubTile };
