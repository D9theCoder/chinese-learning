"use client";

import { Button } from "@/components/ui/button";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { useT } from "@/lib/i18n/LanguageProvider";

export function LessonViewControls({
  mode,
  onChange,
}: {
  mode: "learning" | "source";
  onChange: (mode: "learning" | "source") => void;
}) {
  const t = useT();
  return (
    <SlidingGroup
      segmented
      className="max-md:mt-2 max-md:mb-1.5 max-md:mx-0 mt-4 mb-2 mx-0 reader-view-controls"
      role="group"
      aria-label={t("Lesson view")}
    >
      {(
        [
          ["learning", "Learning"],
          ["source", "Original source"],
        ] as const
      ).map(([view, label]) => (
        <Button
          key={view}
          size="lg"
          variant="secondary"
          aria-pressed={mode === view}
          onClick={() => onChange(view)}
        >
          {t(label)}
        </Button>
      ))}
    </SlidingGroup>
  );
}
