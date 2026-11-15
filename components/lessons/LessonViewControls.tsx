"use client";

import { Button } from "@/components/ui/button";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { ReaderLayout } from "@/lib/storage/preferences";

export function LessonViewControls({
  layout,
  onChange,
}: {
  layout: ReaderLayout;
  onChange: (layout: ReaderLayout) => void;
}) {
  const t = useT();
  return (
    <SlidingGroup
      segmented
      className="max-md:mt-2 max-md:mb-1.5 max-md:mx-0 mt-4 mb-2 mx-0 reader-view-controls"
      role="group"
      aria-label={t("Reading layout")}
    >
      {(
        [
          ["paged", "Paged"],
          ["full", "Full page"],
        ] as const
      ).map(([value, label]) => (
        <Button
          key={value}
          size="lg"
          variant="secondary"
          aria-pressed={layout === value}
          onClick={() => onChange(value)}
        >
          {t(label)}
        </Button>
      ))}
    </SlidingGroup>
  );
}
