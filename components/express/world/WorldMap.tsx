"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Seal } from "@/components/ui/seal";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { expressUrl, worldHref, type WorldPath } from "@/lib/express/routes";
import type { PlanetsMapResponse } from "@/lib/express/types";
import { indexNodes, isPlanetOpen, planetComplete, regionProgress } from "@/lib/express/world/progress";
import { loadNodes, loadSession } from "@/lib/express/world/storage.client";
import type { Planet } from "@/lib/express/world/types";
import { text } from "@/lib/corpus/content";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useResource } from "../use-resource";
import { ArtSlot } from "./ArtSlot";
import { isLevelView, maxAssessmentScore, orbitChunks, parseWorldNodeId } from "./world-helpers";

function planetArtSlotName(planet: Planet) {
  return `planet:${planet.id}`;
}

function sessionNodeLabel(
  path: WorldPath,
  t: ReturnType<typeof useT>,
): string {
  switch (path.kind) {
    case "level":
      return t("Region {order}, Level {index}", { order: path.order, index: path.index });
    case "assessment":
      return t("Region {order}, Assessment {index}", { order: path.order, index: path.index });
    case "boss":
      return t("Region {order}, Boss", { order: path.order });
    case "region":
      return t("Region {order}", { order: path.order });
    case "planet":
      return path.planetId;
  }
}

export function WorldMap({ planetId }: { planetId: string }) {
  const t = useT();
  const router = useRouter();
  const planetsResource = useResource<PlanetsMapResponse>(expressUrl({ kind: "planets" }));
  const data = planetsResource.value?.data;

  const requestedPlanet = data?.planets.find((planet) => planet.id === planetId) ?? null;
  const firstOpenPlanet = data?.planets.find((planet) => isPlanetOpen(planet)) ?? data?.planets[0] ?? null;
  const activePlanet =
    requestedPlanet && isPlanetOpen(requestedPlanet) ? requestedPlanet : firstOpenPlanet;

  const [dismissedLockedId, setDismissedLockedId] = useState<string | null>(null);
  const [selectedLockedPlanet, setSelectedLockedPlanet] = useState<Planet | null>(null);

  const initialLockedPlanet =
    requestedPlanet && !isPlanetOpen(requestedPlanet) && dismissedLockedId !== requestedPlanet.id
      ? requestedPlanet
      : null;
  const lockedNotice = selectedLockedPlanet ?? initialLockedPlanet;

  const worldState = useLiveQuery(
    async () => {
      if (!activePlanet) return { rows: [], session: undefined, storageError: false };
      try {
        const [rows, session] = await Promise.all([
          loadNodes(activePlanet.id),
          loadSession(),
        ]);
        return { rows, session: session ?? null, storageError: false };
      } catch {
        return { rows: [], session: null, storageError: true };
      }
    },
    [activePlanet?.id],
  );

  if (planetsResource.error) {
    return (
      <div className="express-world" data-planet={planetId}>
        <div className="grid gap-4">
          <Button asChild variant="secondary" className="w-fit">
            <Link href="/express">
              <ArrowLeftIcon size={18} aria-hidden="true" />
              <T>Express Learn</T>
            </Link>
          </Button>
          <StudyAlert variant="error">
            <p><T>{planetsResource.error}</T></p>
            <Button variant="secondary" onClick={planetsResource.retry}>
              <T>Retry</T>
            </Button>
          </StudyAlert>
        </div>
      </div>
    );
  }

  if (!data || !activePlanet) {
    return (
      <div className="express-world" data-planet={planetId} role="status" aria-label={t("Loading star chart")}>
        <div className="grid gap-4">
          <Skeleton className="h-9 w-56" />
          <Skeleton className="h-30 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      </div>
    );
  }

  const nodeRecords = indexNodes(worldState?.rows ?? []);
  const regionCards = activePlanet.regions.map((region) => {
    const summary = data.regionSummaries[region.id];
    const progress =
      summary && summary.levelCount > 0
        ? regionProgress(region.id, summary.levelCount, nodeRecords)
        : null;
    return { region, summary, progress };
  });

  const clearedFlags = regionCards.map((entry) => Boolean(entry.progress?.cleared));
  const clearedCount = clearedFlags.filter(Boolean).length;
  const allCleared = planetComplete(clearedFlags);

  // Determine resume target: in-progress v9 session first, else most recently touched unfinished region, else Region 1.
  const sessionTarget = worldState?.session ? parseWorldNodeId(worldState.session.nodeId) : null;
  const validSessionTarget =
    sessionTarget && sessionTarget.planetId === activePlanet.id ? sessionTarget : null;

  const latestTouchedRow = [...(worldState?.rows ?? [])].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0];
  const latestTouchedCard = latestTouchedRow
    ? regionCards.find((entry) => entry.region.id === latestTouchedRow.regionId && !entry.progress?.cleared)
    : undefined;
  const firstOpenCard =
    latestTouchedCard ??
    regionCards.find((entry) => !entry.progress?.cleared) ??
    regionCards[0];

  const resumeHref = validSessionTarget
    ? worldHref(validSessionTarget)
    : firstOpenCard
      ? worldHref({ kind: "region", planetId: activePlanet.id, order: firstOpenCard.region.order })
      : worldHref({ kind: "planet", planetId: activePlanet.id });

  const resumeLabel = validSessionTarget
    ? t("Continue: {target}", { target: sessionNodeLabel(validSessionTarget, t) })
    : latestTouchedCard
      ? t("Continue: Region {order}", { order: latestTouchedCard.region.order })
      : firstOpenCard
        ? t("Start: Region {order}", { order: firstOpenCard.region.order })
        : t("Explore regions");

  const resumeTitle = validSessionTarget
    ? (data.regionSummaries[`${validSessionTarget.planetId}-r${String("order" in validSessionTarget ? validSessionTarget.order : 1).padStart(2, "0")}`]?.title ?? activePlanet.title)
    : firstOpenCard?.summary?.title ?? activePlanet.title;

  const orbits = orbitChunks(regionCards, 5);
  const orbitTitles = [
    t("Orbit I · Inner Lanterns"),
    t("Orbit II · Mid-Sky Crossing"),
    t("Orbit III · Outer Horizon"),
  ];

  function handlePlanetSelect(planet: Planet) {
    if (!isPlanetOpen(planet)) {
      setSelectedLockedPlanet(planet);
      return;
    }
    setSelectedLockedPlanet(null);
    if (planet.id !== activePlanet?.id) {
      router.push(worldHref({ kind: "planet", planetId: planet.id }));
    }
  }

  return (
    <div className="express-world grid gap-5" data-planet={activePlanet.id}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/express">
                <ArrowLeftIcon size={16} aria-hidden="true" />
                <T>Express Learn</T>
              </Link>
            </Button>
            <span className="world-tag" data-tone="accent">
              <T params={{ level: activePlanet.hskLevel }}>{"HSK {level}"}</T>
            </span>
            <span className="world-tag" data-tone={allCleared ? "cleared" : undefined}>
              <T params={{ cleared: clearedCount, total: regionCards.length }}>
                {"{cleared} of {total} cleared"}
              </T>
            </span>
            {allCleared ? (
              <span className="world-tag" data-tone="cleared">
                <Seal data-size="sm" />
                <span><T>Planet complete</T></span>
              </span>
            ) : null}
          </div>
          <h1 className="m-0 text-(length:--type-headline) tracking-tight">
            {activePlanet.title}
          </h1>
        </div>
        <ArtSlot
          name={planetArtSlotName(activePlanet)}
          state={allCleared ? "cleared" : "open"}
          size="lg"
          label={t("{title} planet emblem", { title: activePlanet.title })}
        />
      </header>

      {worldState?.storageError ? (
        <StudyAlert variant="warning">
          <p><T>Saved progress could not be read on this device. All regions stay open to practise.</T></p>
        </StudyAlert>
      ) : null}

      <section aria-label={t("Planets")} className="grid gap-2.5">
        <h2 className="m-0 text-(length:--type-label) world-muted">
          <T>Star chart · Planets</T>
        </h2>
        <div className="world-planet-rail">
          {data.planets.map((planet) => {
            const open = isPlanetOpen(planet);
            const active = planet.id === activePlanet.id;
            const planetCleared = active ? allCleared : false;
            const accessibleLabel = open
              ? t("HSK {level}: {title}, published, {cleared} of {total} regions cleared", {
                  level: planet.hskLevel,
                  title: planet.title,
                  cleared: active ? clearedCount : 0,
                  total: planet.regions.length,
                })
              : t("HSK {level}: {title}, locked, coming later", {
                  level: planet.hskLevel,
                  title: planet.title,
                });

            return (
              <Button
                key={planet.id}
                type="button"
                variant="secondary"
                className="world-planet-btn"
                data-active={active ? "true" : undefined}
                data-locked={!open ? "true" : undefined}
                aria-current={active ? "true" : undefined}
                aria-disabled={!open ? "true" : undefined}
                aria-label={accessibleLabel}
                onClick={() => handlePlanetSelect(planet)}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="world-tag" data-tone={active ? "accent" : undefined}>
                    <T params={{ level: planet.hskLevel }}>{"HSK {level}"}</T>
                  </span>
                  <span className="world-tag" data-tone={open ? (planetCleared ? "cleared" : "accent") : undefined}>
                    {open ? (planetCleared ? <T>Cleared</T> : <T>Open</T>) : <T>Locked</T>}
                  </span>
                </div>
                <ArtSlot
                  name={planetArtSlotName(planet)}
                  state={!open ? "locked" : planetCleared ? "cleared" : "open"}
                  size="sm"
                />
                <span className="text-(length:--type-label) font-semibold leading-snug">
                  {planet.title}
                </span>
                {!open ? (
                  <span className="text-(length:--type-micro) world-muted">
                    <T>Coming later</T>
                  </span>
                ) : null}
              </Button>
            );
          })}
        </div>

        {lockedNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="world-panel flex flex-wrap items-center justify-between gap-3"
          >
            <div className="grid gap-1">
              <strong className="text-(length:--type-label)">
                <T params={{ level: lockedNotice.hskLevel, title: lockedNotice.title }}>
                  {"HSK {level}: {title} is locked"}
                </T>
              </strong>
              <p className="m-0 text-(length:--type-label) world-muted">
                <T params={{ title: activePlanet.title }}>
                  {"This planet cannot be entered yet. Practise regions on {title} while later HSK worlds are charted."}
                </T>
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setDismissedLockedId(lockedNotice.id);
                setSelectedLockedPlanet(null);
              }}
            >
              <T>Got it</T>
            </Button>
          </div>
        ) : null}
      </section>

      <section aria-label={t("Companion briefing and study tools")} className="world-command-deck">
        <div className="world-panel world-gechan-bay">
          <div className="flex items-start gap-3.5">
            <span className="world-gechan-companion">
              <ArtSlot
                name="ge-chan:guide"
                state="guide"
                size="md"
                label={t("Ge-chan companion")}
              />
            </span>
            <div className="grid gap-1 min-w-0">
              <span className="world-tag w-fit" data-tone="accent">
                <T>Ge-chan</T>
              </span>
              <p className="m-0 text-(length:--type-body) leading-snug">
                <T params={{ title: activePlanet.title }}>
                  {"Every sector on {title} is open to explore. Clear each boss at 75 or higher to stamp its cinnabar seal."}
                </T>
              </p>
            </div>
          </div>

          <Link href={resumeHref} className="world-pressable flex items-center justify-between gap-3 px-4 py-3">
            <span className="grid gap-0.5 min-w-0">
              <span className="text-(length:--type-label) font-semibold">
                {resumeLabel}
              </span>
              <span className="text-(length:--type-micro) world-muted truncate">
                {resumeTitle}
              </span>
            </span>
            <ArrowRightIcon size={18} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>

        <div className="world-entry-stack">
          <Link href="/express/words" className="world-pressable world-entry-card">
            <ArtSlot name="icon:word-list" size="sm" />
            <span className="grid gap-0.5 flex-1 min-w-0">
              <span className="text-(length:--type-section) font-semibold">
                <T>Word list</T>
              </span>
              <span className="text-(length:--type-label) world-muted">
                <T params={{ words: data.coverage.words, regions: regionCards.length }}>
                  {"{words} words · {regions} regions"}
                </T>
              </span>
            </span>
            <ChevronRightIcon size={18} className="shrink-0" aria-hidden="true" />
          </Link>

          <Link href="/express/grammar" className="world-pressable world-entry-card">
            <ArtSlot name="icon:grammar" size="sm" />
            <span className="grid gap-0.5 flex-1 min-w-0">
              <span className="text-(length:--type-section) font-semibold">
                <T>Grammar</T>
              </span>
              <span className="text-(length:--type-label) world-muted">
                <T params={{ count: data.coverage.grammar - data.coverage.unclassified }}>
                  {"{count} points · Word, phrase & sentence"}
                </T>
              </span>
            </span>
            <ChevronRightIcon size={18} className="shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-label={t("Regions")} className="world-orbits">
        {orbits.map((chunk, orbitIdx) => {
          const firstOrder = chunk[0]?.region.order ?? 1;
          const lastOrder = chunk[chunk.length - 1]?.region.order ?? firstOrder;
          const orbitCleared = chunk.filter((item) => item.progress?.cleared).length;
          return (
            <div key={orbitIdx} className="world-orbit-tier">
              <div className="world-orbit-header">
                <h2 className="m-0 text-(length:--type-title)">
                  {orbitTitles[orbitIdx] ?? t("Orbit {number}", { number: orbitIdx + 1 })}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="world-tag">
                    <T params={{ from: firstOrder, to: lastOrder }}>
                      {"Regions {from}–{to}"}
                    </T>
                  </span>
                  <span className="world-tag" data-tone={orbitCleared === chunk.length ? "cleared" : undefined}>
                    <T params={{ cleared: orbitCleared, total: chunk.length }}>
                      {"{cleared}/{total} cleared"}
                    </T>
                  </span>
                </div>
              </div>

              <div className="world-sector-grid">
                {chunk.map(({ region, summary, progress }) => {
                  const title = summary?.title ?? t("Lesson {number}", { number: region.lessonNumber });
                  const zhTitle = summary ? text(summary.lessonTitle.zh) : undefined;
                  const levelsDone = progress?.levelsDone ?? 0;
                  const levelsTotal = progress?.levelsTotal ?? summary?.levelCount ?? 0;
                  const assessmentBest = progress ? maxAssessmentScore(progress) : null;
                  const bossState = progress?.boss ?? "untried";
                  const cleared = bossState === "cleared";
                  const inProgress = !cleared && levelsDone > 0;
                  const comingSoon = summary?.status === "coming-soon";

                  return (
                    <Link
                      key={region.id}
                      href={worldHref({ kind: "region", planetId: activePlanet.id, order: region.order })}
                      className="world-pressable world-sector-card"
                      data-cleared={cleared ? "true" : undefined}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ArtSlot
                            name={cleared ? "node:cleared" : inProgress ? "node:in-progress" : "node:open"}
                            state={cleared ? "cleared" : inProgress ? "done" : "open"}
                            size="xs"
                          />
                          <div className="grid min-w-0">
                            <span className="text-(length:--type-micro) world-muted font-semibold">
                              <T params={{ order: region.order, lesson: region.lessonNumber }}>
                                {"Region {order} · L{lesson}"}
                              </T>
                            </span>
                            <span className="text-(length:--type-label) font-semibold leading-tight">
                              {title}
                            </span>
                          </div>
                        </div>
                        {cleared ? <Seal data-size="sm" /> : null}
                      </div>

                      <div className="grid content-start gap-2 min-w-0">
                        {zhTitle ? (
                          <span lang="zh-Hans" className="zh text-(length:--type-section)">
                            {zhTitle}
                          </span>
                        ) : null}
                        {levelsTotal > 0 ? (
                          <div className="world-sector-pips" aria-hidden="true">
                            {Array.from({ length: levelsTotal }, (_, idx) => {
                              const levelView = progress?.nodes
                                .filter(isLevelView)
                                .find((n) => n.node.index === idx + 1);
                              const done = Boolean(levelView?.done);
                              return (
                                <span
                                  key={idx}
                                  className="world-sector-pip"
                                  data-done={done ? "true" : undefined}
                                />
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {comingSoon ? (
                          <span className="world-tag">
                            <T>Coming soon</T>
                          </span>
                        ) : (
                          <>
                            <span className="world-tag" data-tone={levelsDone >= levelsTotal && levelsTotal > 0 ? "accent" : undefined}>
                              <T params={{ done: levelsDone, total: levelsTotal }}>
                                {"{done}/{total} levels"}
                              </T>
                            </span>
                            {assessmentBest !== null ? (
                              <span className="world-tag" data-tone="gold">
                                <T params={{ score: assessmentBest }}>
                                  {"Best {score}%"}
                                </T>
                              </span>
                            ) : null}
                            <span
                              className="world-tag"
                              data-tone={
                                bossState === "cleared"
                                  ? "cleared"
                                  : bossState === "not-defeated"
                                    ? "boss"
                                    : undefined
                              }
                            >
                              {bossState === "cleared" ? (
                                <T>Boss cleared</T>
                              ) : bossState === "not-defeated" ? (
                                <T>Boss not defeated</T>
                              ) : (
                                <T>Boss untried</T>
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
