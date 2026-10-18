"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, Grid2X2, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type MinimapSection = {
  id: string;
  order: number;
  title: string;
  lang: string;
  studied: boolean;
  flagged: boolean;
};

export function LessonMinimap({
  sections,
  selectedId,
  loading,
  flagsUnavailable,
  onNavigate,
}: {
  sections: MinimapSection[];
  selectedId: string;
  loading: boolean;
  flagsUnavailable: boolean;
  onNavigate: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const navigating = useRef(false);
  const current = sections.find((section) => section.id === selectedId);
  const preview = sections.find((section) => section.id === previewId) ?? current;
  const flaggedCount = sections.filter((section) => section.flagged).length;
  const visible = sections
    .filter((section) => !flaggedOnly || section.flagged)
    .sort((a, b) => a.order - b.order);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1100px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function status(section: MinimapSection) {
    if (loading) return "Loading status";
    if (flagsUnavailable) {
      return section.studied ? "Studied · flag status unavailable" : "Status unavailable";
    }
    if (section.flagged) return section.studied ? "Flagged · studied" : "Flagged";
    return section.studied ? "Studied" : "Unfinished";
  }

  function map() {
    return (
      <nav className="lesson-map" aria-label="Section quick navigation" aria-busy={loading}>
        <div className="lesson-map-heading">
          <h2>Sections</h2>
          <span className="small muted">{sections.length}</span>
        </div>
        {flaggedCount || flaggedOnly ? (
          <Button
            className="lesson-map-filter"
            type="button"
            size="sm"
            variant={flaggedOnly ? "default" : "secondary"}
            aria-pressed={flaggedOnly}
            disabled={(loading || flagsUnavailable) && !flaggedOnly}
            onClick={() => setFlaggedOnly((value) => !value)}
          >
            <Bookmark aria-hidden="true" />
            {flaggedOnly ? "Show all sections" : `Flagged only (${flaggedCount})`}
          </Button>
        ) : null}
        {visible.length ? (
          <ul className="lesson-map-items" onMouseLeave={() => setPreviewId(null)}>
            {visible.map((section) => (
              <li key={section.id}>
                <a
                  className={`lesson-map-link${section.flagged ? " study-flagged" : ""}`}
                  data-state={loading ? "loading" : section.studied ? "perfect" : "neutral"}
                  aria-current={selectedId === section.id ? "location" : undefined}
                  aria-label={`${section.order}. ${section.title} · ${status(section)}`}
                  title={`${section.title} · ${status(section)}`}
                  href={`#${section.id}`}
                  onMouseEnter={() => setPreviewId(section.id)}
                  onFocus={() => setPreviewId(section.id)}
                  onBlur={() => setPreviewId(null)}
                  onClick={() => {
                    navigating.current = open;
                    setOpen(false);
                    setPreviewId(null);
                    onNavigate(section.id);
                  }}
                >
                  <span className="lesson-map-order">{section.order}</span>
                  {!loading && section.studied ? <Check className="lesson-map-check" aria-hidden="true" /> : null}
                  {!loading && section.flagged ? <Bookmark className="lesson-map-flag" aria-hidden="true" /> : null}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Empty className="study-empty" role="status">
            <p>No visible sections are flagged. Show all sections to continue.</p>
          </Empty>
        )}
        {preview ? (
          <p className="lesson-map-preview">
            <span lang={preview.lang}>{preview.order}. {preview.title}</span>
            <span className="small muted">{status(preview)}</span>
          </p>
        ) : null}
        <div className="lesson-map-legend" role="group" aria-label="Section status key">
          <span><Square aria-hidden="true" /> Current</span>
          <span><Check aria-hidden="true" /> Studied</span>
          <span><Bookmark aria-hidden="true" /> Flagged</span>
          <span><Square aria-hidden="true" /> Unfinished</span>
        </div>
      </nav>
    );
  }

  if (!sections.length) return null;

  return (
    <>
      <aside className="lesson-map-desktop" aria-label="Lesson sections">{map()}</aside>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            className="lesson-map-toggle"
            size="icon"
            aria-label="Open section map"
            title={current ? `Sections · current section ${current.order}` : "Sections"}
          >
            <Grid2X2 aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="lesson-map-popover"
          aria-label="Lesson sections"
          side="top"
          align="end"
          sideOffset={12}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            const active = event.currentTarget instanceof HTMLElement
              ? event.currentTarget.querySelector<HTMLElement>('[aria-current="location"]')
              : null;
            if (active) {
              event.preventDefault();
              active.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (navigating.current) event.preventDefault();
            navigating.current = false;
          }}
        >
          {map()}
        </PopoverContent>
      </Popover>
    </>
  );
}
