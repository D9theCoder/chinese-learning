"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Seal } from "@/components/ui/seal";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { WorldRegionResponse } from "@/lib/express/types";
import { assessmentLevels } from "@/lib/express/world/planets";
import { indexNodes, isPlanetOpen, regionProgress } from "@/lib/express/world/progress";
import { BOSS_PASS_MARK } from "@/lib/express/world/rules";
import { loadNodes, loadSession } from "@/lib/express/world/storage.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useResource } from "../use-resource";
import { ArtFrame, BossMonster, GeChanCompanion, PlanetArt, RegionNode } from "./art";
import { isAssessmentView, isBossView, isLevelView, parseWorldNodeId } from "./world-helpers";

export function RegionPath({ planetId, order }: { planetId: string; order: number }) {
  const t = useT();
  const regionResource = useResource<WorldRegionResponse>(
    expressUrl({ kind: "region", planetId, order }),
  );
  const data = regionResource.value?.data;

  const progressState = useLiveQuery(
    async () => {
      try {
        const [rows, session] = await Promise.all([
          loadNodes(planetId),
          loadSession(),
        ]);
        return { rows, session: session ?? null, storageError: false };
      } catch {
        return { rows: [], session: null, storageError: true };
      }
    },
    [planetId, order],
  );

  const planetHref = worldHref({ kind: "planet", planetId });
  const fallbackHref = worldHref({ kind: "planet", planetId: "hsk-1" });

  if (regionResource.error) {
    return (
      <div className="express-world grid gap-4" data-planet={planetId}>
        <Button asChild variant="secondary" className="w-fit">
          <Link href={fallbackHref}>
            <ArrowLeftIcon size={18} aria-hidden="true" />
            <T>Star chart</T>
          </Link>
        </Button>
        <StudyAlert variant="error">
          <p><T>{regionResource.error}</T></p>
          <Button variant="secondary" onClick={regionResource.retry}>
            <T>Retry</T>
          </Button>
        </StudyAlert>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="express-world grid gap-4" data-planet={planetId} role="status" aria-label={t("Loading region path")}>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  const regionTitle = data.region.title ?? t("Region {order}", { order: data.region.order });
  const levelCount = data.content?.levels.length ?? 0;
  const nodeRecords = indexNodes(
    (progressState?.rows ?? []).filter((row) => row.regionId === data.region.id),
  );
  const progress =
    levelCount > 0 ? regionProgress(data.region.id, levelCount, nodeRecords) : null;

  const sessionTarget = progressState?.session
    ? parseWorldNodeId(progressState.session.nodeId)
    : null;
  const regionSessionTarget =
    sessionTarget &&
    sessionTarget.planetId === planetId &&
    "order" in sessionTarget &&
    sessionTarget.order === order
      ? sessionTarget
      : null;

  const bossView = progress?.nodes.find(isBossView);
  const bossStatus = bossView?.status ?? "untried";
  const bossBestScore = bossView?.bestScore ?? null;
  const cleared = Boolean(progress?.cleared);

  const levelsByIndex = new Map(
    (data.content?.levels ?? []).map((level) => [level.index, level]),
  );

  const trackViews = (progress?.nodes ?? []).filter((view) => view.node.kind !== "boss");

  return (
    <div className="express-world grid gap-5" data-planet={planetId}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={planetHref}>
                <ArrowLeftIcon size={16} aria-hidden="true" />
                {data.planet.title}
              </Link>
            </Button>
            <span className="world-tag" data-tone="accent">
              <T params={{ order: data.region.order, lesson: data.region.lessonNumber }}>
                {"Region {order} · L{lesson}"}
              </T>
            </span>
            {progress ? (
              <span className="world-tag">
                <T params={{ done: progress.levelsDone, total: progress.levelsTotal }}>
                  {"{done}/{total} levels"}
                </T>
              </span>
            ) : null}
            {cleared ? (
              <span className="world-tag" data-tone="cleared">
                <Seal data-size="sm" />
                <span><T>Region cleared</T></span>
              </span>
            ) : null}
          </div>
          <h1 className="m-0 text-(length:--type-headline) tracking-tight">
            {regionTitle}
          </h1>
        </div>
        <ArtFrame size="lg" label={t("{title} planet emblem", { title: data.planet.title })}>
          <PlanetArt planetId={data.planet.id} state={isPlanetOpen(data.planet) ? "published" : "locked"} />
        </ArtFrame>
      </header>

      {progressState?.storageError ? (
        <StudyAlert variant="warning">
          <p><T>Saved progress could not be read on this device. All nodes stay open to practise.</T></p>
        </StudyAlert>
      ) : null}

      <section aria-label={t("Region guide")} className="world-panel world-gechan-bay">
        <div className="flex items-start gap-3.5">
          <span className="world-gechan-companion">
            <ArtFrame size="md" label={t("Ge-chan companion")}>
              <GeChanCompanion mood="neutral" />
            </ArtFrame>
          </span>
          <div className="grid gap-1 min-w-0">
            <span className="world-tag w-fit" data-tone="accent">
              <T>Ge-chan</T>
            </span>
            <p className="m-0 text-(length:--type-body) leading-snug">
              {data.region.hook ?? t("Every stop along this route is open. Practise the levels, test yourself in assessments, and face the boss.")}
            </p>
          </div>
        </div>

        {regionSessionTarget ? (
          <Link
            href={worldHref(regionSessionTarget)}
            className="world-pressable flex items-center justify-between gap-3 px-4 py-3"
          >
            <span className="text-(length:--type-label) font-semibold">
              {regionSessionTarget.kind === "boss" ? (
                <T>Resume boss trial</T>
              ) : regionSessionTarget.kind === "assessment" ? (
                <T params={{ index: regionSessionTarget.index }}>{"Resume Assessment {index}"}</T>
              ) : regionSessionTarget.kind === "level" ? (
                <T params={{ index: regionSessionTarget.index }}>{"Resume Level {index}"}</T>
              ) : null}
            </span>
            <ArrowRightIcon size={18} className="shrink-0" aria-hidden="true" />
          </Link>
        ) : null}
      </section>

      {data.status === "coming-soon" ? (
        <div className="world-panel grid gap-3">
          <h2 className="m-0 text-(length:--type-title)">
            <T>Coming soon</T>
          </h2>
          <p className="m-0 text-(length:--type-body) world-muted">
            <T>This region is not charted yet. Return to the star chart to choose another open region.</T>
          </p>
          <Button asChild variant="secondary" className="w-fit">
            <Link href={planetHref}>
              <T params={{ title: data.planet.title }}>{"Back to {title}"}</T>
            </Link>
          </Button>
        </div>
      ) : (
        <section aria-label={t("Region nodes")} className="grid gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-(length:--type-title)">
              <T>Route nodes</T>
            </h2>
            <span className="text-(length:--type-label) world-muted">
              <T>All nodes are open in any order</T>
            </span>
          </div>

          <div className="world-node-track">
            {trackViews.map((view) => {
              if (isLevelView(view)) {
                const level = levelsByIndex.get(view.node.index);
                const done = view.done;
                const href = worldHref({
                  kind: "level",
                  planetId,
                  order,
                  index: view.node.index,
                });

                return (
                  <Link
                    key={view.node.id}
                    href={href}
                    className="world-pressable world-node-card"
                    data-world-host
                    data-node-kind="level"
                    data-node-done={done ? "true" : undefined}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ArtFrame size="sm">
                          <RegionNode state={done ? "done" : "open"} />
                        </ArtFrame>
                        <div className="grid min-w-0">
                          <span className="world-tag w-fit" data-tone={done ? "cleared" : "accent"}>
                            <T params={{ index: view.node.index }}>{"L{index}"}</T>
                          </span>
                          <span className="mt-1 text-(length:--type-section) font-semibold leading-snug">
                            {level?.title ?? t("Level {index}", { index: view.node.index })}
                          </span>
                        </div>
                      </div>
                      {done ? <Seal data-size="sm" /> : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {level ? (
                          <span className="world-tag">
                            <T params={{ steps: level.steps.length, minutes: level.minutes }}>
                              {"{steps} steps · {minutes} min"}
                            </T>
                          </span>
                        ) : null}
                        <span className="world-tag" data-tone={done ? "cleared" : undefined}>
                          {done ? <T>Done</T> : <T>Open</T>}
                        </span>
                      </div>
                      <ChevronRightIcon size={18} className="shrink-0" aria-hidden="true" />
                    </div>
                  </Link>
                );
              }

              if (isAssessmentView(view)) {
                const covered = assessmentLevels(view.node.afterLevel).map((n) => `L${n}`).join(" · ");
                const href = worldHref({
                  kind: "assessment",
                  planetId,
                  order,
                  index: view.node.index,
                });

                return (
                  <Link
                    key={view.node.id}
                    href={href}
                    className="world-pressable world-node-card"
                    data-world-host
                    data-node-kind="assessment"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ArtFrame size="sm">
                          <RegionNode state={view.bestScore !== null ? "assessment-done" : "assessment"} />
                        </ArtFrame>
                        <div className="grid min-w-0">
                          <span className="world-tag w-fit" data-tone="gold">
                            <T params={{ index: view.node.index }}>{"A{index}"}</T>
                          </span>
                          <span className="mt-1 text-(length:--type-section) font-semibold leading-snug">
                            <T params={{ index: view.node.index }}>{"Assessment {index}"}</T>
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="m-0 text-(length:--type-label) world-muted">
                      <T params={{ levels: covered }}>{"Covers {levels}"}</T>
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="world-tag" data-tone="gold">
                          <T>Scored · Not counted</T>
                        </span>
                        <span className="world-tag" data-tone={view.bestScore !== null ? "accent" : undefined}>
                          {view.bestScore !== null ? (
                            <T params={{ score: view.bestScore }}>{"Best {score}%"}</T>
                          ) : (
                            <T>Untried</T>
                          )}
                        </span>
                      </div>
                      <ChevronRightIcon size={18} className="shrink-0" aria-hidden="true" />
                    </div>
                  </Link>
                );
              }

              return null;
            })}
          </div>

          {bossView ? (
            <Link
              href={worldHref({ kind: "boss", planetId, order })}
              className="world-pressable world-boss-card"
              data-world-host
              data-cleared={cleared ? "true" : undefined}
            >
              <ArtFrame size="lg" label={t("{title} boss monster", { title: regionTitle })}>
                <BossMonster monsterId={data.region.id} state={cleared ? "defeated" : "idle"} />
              </ArtFrame>

              <div className="grid gap-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="world-tag" data-tone={cleared ? "cleared" : "boss"}>
                    <T>BOSS</T>
                  </span>
                  <span className="world-tag" data-tone="gold">
                    <T params={{ mark: BOSS_PASS_MARK }}>{"Pass mark {mark}"}</T>
                  </span>
                  {cleared ? <Seal data-size="sm" /> : null}
                </div>
                <h3 className="m-0 text-(length:--type-title)">
                  <T>Region boss trial</T>
                </h3>
                <p className="m-0 text-(length:--type-label) world-muted">
                  <T params={{ mark: BOSS_PASS_MARK }}>
                    {"Score {mark} or higher to defeat the boss and clear this region."}
                  </T>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 justify-self-start md:justify-self-end">
                <span
                  className="world-tag"
                  data-tone={
                    bossStatus === "cleared"
                      ? "cleared"
                      : bossStatus === "not-defeated"
                        ? "boss"
                        : undefined
                  }
                >
                  {bossStatus === "cleared" ? (
                    <T params={{ score: bossBestScore ?? BOSS_PASS_MARK }}>
                      {"Boss cleared · Best {score}%"}
                    </T>
                  ) : bossStatus === "not-defeated" ? (
                    <T params={{ score: bossBestScore ?? 0 }}>
                      {"Boss not defeated · Best {score}%"}
                    </T>
                  ) : (
                    <T>Boss untried</T>
                  )}
                </span>
                <ArrowRightIcon size={20} className="shrink-0" aria-hidden="true" />
              </div>
            </Link>
          ) : null}
        </section>
      )}
    </div>
  );
}
