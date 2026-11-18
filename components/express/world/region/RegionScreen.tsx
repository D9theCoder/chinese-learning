"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useResource } from "@/components/express/use-resource";
import { WorldBackButton, WorldButton } from "@/components/express/world/ui/controls";
import { Starfield } from "@/components/express/world/ui/Starfield";
import { parseWorldNodeId } from "@/components/express/world/world-helpers";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { WorldRegionResponse } from "@/lib/express/types";
import { indexNodes, regionProgress } from "@/lib/express/world/progress";
import { loadNodes, loadSession } from "@/lib/express/world/storage.client";
import { buildTrail } from "@/lib/express/world/trail";
import { useT } from "@/lib/i18n/LanguageProvider";
import { Trail } from "./Trail";

const ground = "relative flex-1 overflow-hidden bg-night-deep text-on-night";
// The content fills the ground absolutely, so the ground takes the screen's height and the trail scrolls inside it.
const column = "absolute inset-0 flex min-h-0 flex-col";

/**
 * A region (`/express/<planet>/r<NN>`): its levels and shadow duels as a trail
 * climbing to the boss, Ge-chan beside the next stop
 * (docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md §5). One back control,
 * the region's name and one plain line of progress; no cards, tags or counts.
 */
export function RegionScreen({ planetId, order }: { planetId: string; order: number }) {
  const t = useT();
  const resource = useResource<WorldRegionResponse>(expressUrl({ kind: "region", planetId, order }));
  const data = resource.value?.data;
  const backHref = worldHref({ kind: "planet", planetId });

  const stored = useLiveQuery(async () => {
    try {
      const [rows, session] = await Promise.all([loadNodes(planetId), loadSession()]);
      return { rows, session: session ?? null, unreadable: false };
    } catch {
      return { rows: [], session: null, unreadable: true };
    }
  }, [planetId, order]);

  const trail = useMemo(() => {
    if (!data?.content || !stored) return null;
    const regionRows = stored.rows.filter((row) => row.regionId === data.region.id);
    const progress = regionProgress(data.region.id, data.content.levels.length, indexNodes(regionRows));
    return buildTrail({
      planetId,
      order,
      progress,
      levelTitles: new Map(data.content.levels.map((level) => [level.index, level.title])),
      session: stored.session ? parseWorldNodeId(stored.session.nodeId) : null,
      bossName: data.content.story?.boss.name ?? null,
      t,
    });
  }, [data, stored, planetId, order, t]);

  if (resource.error) {
    return (
      <div className={ground} data-planet={planetId}>
        <Starfield className="absolute inset-0 size-full" />
        <div className="relative grid max-w-sm gap-4 p-4">
          <WorldBackButton href={backHref} label={t("Back to the planet")} />
          <h1 className="m-0 text-(length:--type-title)">{t("This region did not load")}</h1>
          <p className="m-0 text-on-night-muted">{t(resource.error)}</p>
          <WorldButton tone="paper" onClick={resource.retry} className="w-fit">
            {t("Retry")}
          </WorldButton>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={ground} data-planet={planetId} role="status" aria-label={t("Loading region")}>
        <Starfield className="absolute inset-0 size-full" />
      </div>
    );
  }

  const title = data.region.title ?? data.planet.title;
  // Ge-chan's line: the region's own beat after a win or a loss at the boss, else its hook.
  const story = data.content?.story;
  const hook = (trail?.cleared ? story?.afterWin : trail?.bossLost ? story?.afterLoss : null) ?? data.region.hook ?? t("Pick a stop and we start.");

  return (
    <div className={ground} data-planet={planetId}>
      <Starfield className="absolute inset-0 size-full" />
      <div className={column}>
      <header className="relative z-10 flex items-center gap-3 p-4 md:px-8 md:pt-6">
        <WorldBackButton href={backHref} label={t("Back to {title}", { title: data.planet.title })} />
        <div className="min-w-0">
          <h1 className="m-0 truncate text-(length:--type-title) font-[650] tracking-tight">{title}</h1>
          {trail ? <p className="m-0 mt-0.5 text-(length:--type-label) text-on-night-muted">{trail.summary}</p> : null}
        </div>
      </header>

      {data.status === "coming-soon" || !data.content ? (
        <p className="relative m-0 px-4 text-(length:--type-body) text-on-night-muted md:px-8">
          {t("This region is not charted yet. Go back and pick another.")}
        </p>
      ) : (
        <>
          {stored?.unreadable ? (
            <p role="status" className="relative z-10 m-0 px-4 text-(length:--type-label) text-on-night-muted md:px-8">
              {t("Saved progress could not be read on this device. Every stop stays open.")}
            </p>
          ) : null}
          <p className="relative z-10 mx-4 mb-1 rounded-2xl bg-night px-3.5 py-2.5 text-(length:--type-label) leading-snug [@media(max-height:700px)]:line-clamp-2 lg:hidden">{hook}</p>
          {trail ? <Trail trail={trail} hook={hook} /> : <div className="flex-1" role="status" aria-label={t("Loading region")} />}
        </>
      )}
      </div>
    </div>
  );
}
