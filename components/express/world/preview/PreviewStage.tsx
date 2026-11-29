"use client";

import { BossStage } from "@/components/express/world/boss/BossStage";
import { WorldBackButton, WorldLink } from "@/components/express/world/ui/controls";
import { worldHref, type WorldPath } from "@/lib/express/routes";
import { regionKey } from "@/lib/express/world/planets";
import { previewChapter } from "@/lib/express/world/preview";
import { useT } from "@/lib/i18n/LanguageProvider";

type StagePath = Extract<WorldPath, { kind: "level" | "assessment" | "boss" }>;

/**
 * A preview chapter's level, shadow duel or boss: its painted scene (and the
 * boss on it), saying plainly that the lessons come later.
 */
export function PreviewStage({ route }: { route: StagePath }) {
  const t = useT();
  const chapter = previewChapter(route.planetId, route.order);
  if (!chapter) return null;
  const regionHref = worldHref({ kind: "region", planetId: route.planetId, order: route.order });
  const heading =
    route.kind === "boss" ? chapter.boss : route.kind === "assessment" ? t("Shadow duel") : t("Level {index}", { index: route.index });

  return (
    <div className="world-player" data-world-screen="preview" data-paper-phase={route.kind === "level" ? undefined : "intro"}>
      <header className="world-paper-header grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2.5">
        <WorldBackButton href={regionHref} label={t("Back to region")} />
        <p className="m-0 truncate text-center text-(length:--type-label) font-semibold">{chapter.title}</p>
        <span aria-hidden="true" />
      </header>
      <section className="world-player-stage justify-items-center text-center">
        {route.kind === "level" ? null : (
          <div className="relative grid justify-items-center">
            <BossStage
              planetId={route.planetId}
              chapter={regionKey(route.order)}
              shadow={route.kind === "assessment"}
              className="h-[clamp(160px,34dvh,320px)] w-auto"
            />
            <span aria-hidden="true" className="-mt-5 h-2.5 w-3/5 rounded-[50%] bg-night-deep opacity-60" />
          </div>
        )}
        <div className="world-plate grid w-full max-w-md gap-2 justify-self-center">
          <h1 className="m-0 text-(length:--type-headline) leading-tight font-[650] tracking-tight">{heading}</h1>
          <p className="m-0 text-(length:--type-body)">{t("Lessons coming later")}</p>
        </div>
        <WorldLink href={regionHref} tone="paper" transitionTypes={["world-out"]} className="min-h-12 w-full max-w-md justify-self-center">
          {t("Back to region")}
        </WorldLink>
      </section>
    </div>
  );
}
