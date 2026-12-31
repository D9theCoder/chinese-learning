"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkIcon, CheckIcon, GridIcon, SquareIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const lessonMapCheckClass = "absolute w-[11px] h-[11px] [stroke-width:2.5] bottom-[3px] left-[3px]";

const lessonMapFlagClass =
  "absolute w-[11px] h-[11px] [stroke-width:2.5] top-[3px] right-[3px] text-destructive [fill:var(--danger-background)]";

const lessonMapItemsClass =
  "list-none p-1 -m-1 grid [grid-template-columns:repeat(4,_44px)] gap-2 max-h-[min(244px,_35dvh)] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--scrollbar-thumb)_var(--background)]";

const lessonMapLegendClass =
  "grid items-center flex-wrap gap-y-1.5 gap-x-3 [grid-template-columns:1fr_1fr] text-(length:--type-micro) text-muted-foreground";

const lessonMapPopoverClass =
  "data-[slot=popover-content]:w-72 data-[slot=popover-content]:max-w-[calc(100vw_-_32px)] data-[slot=popover-content]:max-h-(--radix-popover-content-available-height) data-[slot=popover-content]:overflow-y-auto data-[slot=popover-content]:p-4 data-[slot=popover-content]:bg-card data-[slot=popover-content]:border data-[slot=popover-content]:border-border data-[slot=popover-content]:rounded-(--radius) data-[slot=popover-content]:[box-shadow:none] min-[1100px]:data-[slot=popover-content]:hidden";

const lessonMapPreviewClass =
  "min-h-14 mt-3.5 mb-2.5 mx-0 rounded-(--radius) border border-border bg-background/60 p-2.5 text-(length:--type-label) leading-[1.5]";

const lessonMapToggleClass =
  "fixed right-[max(18px,_env(safe-area-inset-right))] bottom-[calc(var(--chrome-nav,77px)_+_9px)] z-[21] w-[52px] h-[52px] p-0 rounded-(--radius-control) data-[state=open]:bg-primary-hover md:bottom-[calc(env(safe-area-inset-bottom)_+_9px)] min-[1100px]:hidden";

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
  partInfo,
  loading,
  flagsUnavailable,
  onNavigate,
}: {
  sections: MinimapSection[];
  selectedId: string;
  partInfo?: { part: number; total: number } | null;
  loading: boolean;
  flagsUnavailable: boolean;
  onNavigate: (id: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const navigating = useRef(false);
  const current = sections.find((section) => section.id === selectedId);
  const preview = sections.find((section) => section.id === previewId) ?? current;
  const flaggedCount = sections.filter((section) => section.flagged).length;
  const studiedCount = sections.filter((section) => section.studied).length;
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
    if (loading) return t("Loading status");
    if (flagsUnavailable) {
      return section.studied ? t("Studied · flag status unavailable") : t("Status unavailable");
    }
    if (section.flagged) return section.studied ? t("Flagged · studied") : t("Flagged");
    return section.studied ? t("Studied") : t("Unfinished");
  }

  function map() {
    return (
      <nav className="lesson-map" aria-label={t("Section quick navigation")} aria-busy={loading}>
        <div className="flex items-center flex-wrap gap-2 justify-between mb-2 lesson-map-heading">
          <h2><T>Sections</T></h2>
          <span className="small muted">
            {loading
              ? `${sections.length}`
              : t("{done}/{total} studied", { done: studiedCount, total: sections.length })}
          </span>
        </div>
        {current ? (
          <p className="mt-0 mb-3 text-(length:--type-micro) text-muted-foreground">
            <T params={{ order: current.order }}>{"Now on section {order}"}</T>
            {partInfo && partInfo.total > 1
              ? ` · ${t("Part {part} of {total}", { part: partInfo.part, total: partInfo.total })}`
              : ""}
          </p>
        ) : null}
        {flaggedCount || flaggedOnly ? (
          <Button
            className="data-[slot=button]:w-full data-[slot=button]:mb-3"
            type="button"
            size="sm"
            variant={flaggedOnly ? "default" : "secondary"}
            aria-pressed={flaggedOnly}
            disabled={(loading || flagsUnavailable) && !flaggedOnly}
            onClick={() => setFlaggedOnly((value) => !value)}
          >
            <BookmarkIcon aria-hidden="true" />
            {flaggedOnly ? t("Show all sections") : t("Flagged only ({count})", { count: flaggedCount })}
          </Button>
        ) : null}
        {visible.length ? (
          <ul className={lessonMapItemsClass} onMouseLeave={() => setPreviewId(null)}>
            {visible.map((section) => (
              <li key={section.id}>
                <a
                  className={`relative grid place-items-center w-11 h-11 border border-border dark:border-control-border rounded-(--radius-control) bg-card text-muted-foreground no-underline data-[state=perfect]:bg-(--here) data-[state=perfect]:text-foreground hover:border-primary aria-[current]:[outline:2px_solid_var(--foreground)] aria-[current]:[outline-offset:2px] aria-[current]:font-bold focus-visible:[outline:3px_solid_var(--focus)] focus-visible:[outline-offset:1px] [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] [transition-property:background-color,_border-color,_color,_opacity,_transform] lesson-map-link${section.flagged ? " study-flagged" : ""}`}
                  data-state={loading ? "loading" : section.studied ? "perfect" : "neutral"}
                  aria-current={selectedId === section.id ? "location" : undefined}
                  aria-label={`${section.order}. ${section.title} · ${status(section)}`}
                  title={`${section.title} · ${status(section)}`}
                  href={`#${section.id}`}
                  onMouseEnter={() => setPreviewId(section.id)}
                  onFocus={() => setPreviewId(section.id)}
                  onBlur={() => setPreviewId(null)}
                  onClick={(event) => {
                    event.preventDefault();
                    navigating.current = open;
                    setOpen(false);
                    setPreviewId(null);
                    onNavigate(section.id);
                  }}
                >
                  <span className="text-(length:--type-label) tabular-nums font-[650]">{section.order}</span>
                  {!loading && section.studied ? (
                    <CheckIcon className={cn(lessonMapCheckClass, "lesson-map-check")} aria-hidden="true" />
                  ) : null}
                  {!loading && section.flagged ? (
                    <BookmarkIcon className={cn(lessonMapFlagClass, "lesson-map-flag")} aria-hidden="true" />
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <StudyEmpty role="status">
            <p><T>No visible sections are flagged. Show all sections to continue.</T></p>
          </StudyEmpty>
        )}
        {preview ? (
          <div className={cn(lessonMapPreviewClass, "lesson-map-preview")}>
            <span className="block font-medium text-foreground" lang={preview.lang}>
              {preview.order}. {preview.title}
            </span>
            <span className="small muted">{status(preview)}</span>
          </div>
        ) : null}
        <div
          className={cn(lessonMapLegendClass, "lesson-map-legend")}
          role="group"
          aria-label={t("Section status key")}
        >
          <span>
            <SquareIcon aria-hidden="true" /> <T>Current</T>
          </span>
          <span>
            <CheckIcon aria-hidden="true" /> <T>Studied</T>
          </span>
          <span>
            <BookmarkIcon aria-hidden="true" /> <T>Flagged</T>
          </span>
          <span>
            <SquareIcon aria-hidden="true" /> <T>Unfinished</T>
          </span>
        </div>
      </nav>
    );
  }

  if (!sections.length) return null;

  return (
    <>
      <aside
        className="hidden min-[1100px]:block min-[1100px]:self-stretch lesson-map-desktop"
        aria-label={t("Lesson sections")}
      >
        {map()}
      </aside>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            className={cn(lessonMapToggleClass, "lesson-map-toggle")}
            size="icon"
            aria-label={t("Open section map")}
            title={current ? t("Sections · current section {order}", { order: current.order }) : t("Sections")}
          >
            <GridIcon aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className={lessonMapPopoverClass}
          aria-label={t("Lesson sections")}
          side="top"
          align="end"
          sideOffset={12}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            const active =
              event.currentTarget instanceof HTMLElement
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
