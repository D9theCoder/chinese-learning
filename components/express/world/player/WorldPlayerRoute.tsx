"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CloseIcon } from "@/components/icons";
import { DevicePronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { useResource } from "@/components/express/use-resource";
import { expressUrl, worldHref, type WorldPath } from "@/lib/express/routes";
import type { RegionResponse } from "@/lib/express/world/types";
import { contentRevision } from "@/lib/express/world/papers";
import { isPlanetOpen } from "@/lib/express/world/progress";
import type { PaperSession } from "@/lib/express/world/session";
import {
  loadLevelDraft,
  loadLevelDraftMisses,
  loadNodeAndSession,
  loadOrStartPaperSession,
} from "@/lib/express/world/session-storage";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldNodeRecord } from "@/lib/storage/db.client";
import { readingClasses, useAppPreferences } from "@/lib/storage/preferences";
import { cn } from "cn";
import { LevelPlayer } from "./LevelPlayer";
import { PaperPlayer } from "./PaperPlayer";
import { lessonPath } from "@/lib/corpus/ids";

export type WorldPlayerTarget = Extract<WorldPath, { kind: "level" | "assessment" | "boss" }>;

type LoadedState =
  | { kind: "ready-level"; nodeId: string; existingNode?: WorldNodeRecord; initialStepIndex?: number; initialMisses?: number }
  | { kind: "ready-paper"; nodeId: string; paperSession: PaperSession }
  | { kind: "not-found"; message: string }
  | { kind: "load-error"; message: string };

export function WorldPlayerRoute({ route }: { route: WorldPlayerTarget }) {
  const t = useT();
  const preferences = useAppPreferences();
  const soundEnabled = preferences?.soundEffects !== false;
  const routeKey = worldHref(route);
  const regionUrl = expressUrl({ kind: "region", planetId: route.planetId, order: route.order });
  const resource = useResource<RegionResponse>(regionUrl);

  const data = resource.value?.data;
  const content = data?.content ?? null;
  const [reloadCount, setReloadCount] = useState(0);
  const [loadedState, setLoadedState] = useState<{ key: string; value: LoadedState } | null>(null);

  const stateKey = content ? `${routeKey}:${content.id}:${reloadCount}` : `${routeKey}:${reloadCount}`;

  useEffect(() => {
    if (!data || !isPlanetOpen(data.planet)) return;
    let active = true;

    if (!content) {
      queueMicrotask(() => {
        if (active) {
          setLoadedState({
            key: stateKey,
            value: { kind: "not-found", message: "This region has no study material yet." },
          });
        }
      });
      return () => {
        active = false;
      };
    }

    const nodes = data.nodes;
    if (route.kind === "level") {
      const targetNode = nodes.find(
        (node) => node.kind === "level" && node.index === route.index,
      );
      if (!targetNode) {
        queueMicrotask(() => {
          if (active) {
            setLoadedState({
              key: stateKey,
              value: { kind: "not-found", message: "This level does not exist in this region." },
            });
          }
        });
        return () => {
          active = false;
        };
      }
      const revision = data.contentRevision ?? contentRevision(content);
      void loadNodeAndSession(targetNode.id)
        .then(({ node }) => {
          if (!active) return;
          const initialStepIndex = loadLevelDraft(targetNode.id, revision);
          const initialMisses = loadLevelDraftMisses(targetNode.id, revision);
          setLoadedState({
            key: stateKey,
            value: {
              kind: "ready-level",
              nodeId: targetNode.id,
              existingNode: node,
              initialStepIndex,
              initialMisses,
            },
          });
        })
        .catch(() => {
          if (!active) return;
          setLoadedState({
            key: stateKey,
            value: { kind: "load-error", message: "Could not load your saved progress on this device." },
          });
        });
      return () => {
        active = false;
      };
    }

    const paperNode =
      route.kind === "boss"
        ? nodes.find((node) => node.kind === "boss")
        : nodes.find((node) => node.kind === "assessment" && node.index === route.index);

    if (!paperNode) {
      queueMicrotask(() => {
        if (active) {
          setLoadedState({
            key: stateKey,
            value: { kind: "not-found", message: "This activity does not exist in this region." },
          });
        }
      });
      return () => {
        active = false;
      };
    }

    const afterLevel = paperNode.kind === "assessment" ? paperNode.afterLevel : undefined;
    void loadOrStartPaperSession({
      region: content,
      planetId: route.planetId,
      kind: route.kind,
      afterLevel,
    })
      .then((paperSession) => {
        if (!active) return;
        setLoadedState({
          key: stateKey,
          value: {
            kind: "ready-paper",
            nodeId: paperSession.nodeId,
            paperSession,
          },
        });
      })
      .catch(() => {
        if (!active) return;
        setLoadedState({
          key: stateKey,
          value: { kind: "load-error", message: "Could not load your saved progress on this device." },
        });
      });

    return () => {
      active = false;
    };
  }, [data, content, route, stateKey]);

  const castById = useMemo(() => {
    const entries = data?.cast ?? [];
    return new Map(entries.map((member) => [member.id, member]));
  }, [data?.cast]);

  const regionHref = worldHref({ kind: "region", planetId: route.planetId, order: route.order });
  const classNames = cn(readingClasses(preferences));

  if (resource.error) {
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    return (
      <div className={cn("world-player", classNames)} data-world-screen="error">
        <header className="world-player-header">
          <Button asChild variant="ghost" size="icon">
            <Link href="/express" aria-label={t("Back to Express Learn")}>
              <CloseIcon aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <section className="world-player-stage">
          <StudyAlert variant="error">
            <p className="m-0">
              {offline
                ? t("This region has not been cached on this device yet. Connect to load it, or open a previously visited region.")
                : t(resource.error)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={resource.retry}>
                {t("Retry")}
              </Button>
              <Button asChild variant="ghost">
                <Link href="/express">{t("Back to Express Learn")}</Link>
              </Button>
            </div>
          </StudyAlert>
        </section>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={cn("world-player", classNames)} data-world-screen="loading" role="status" aria-label={t("Loading Express Learn")}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }

  if (!isPlanetOpen(data.planet)) {
    return (
      <div className={cn("world-player", classNames)} data-world-screen="locked">
        <header className="world-player-header">
          <Button asChild variant="ghost" size="icon">
            <Link href="/express" aria-label={t("Back to Express Learn")}>
              <CloseIcon aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <section className="world-player-stage">
          <StudyAlert variant="error">
            <p className="m-0">{t("This planet is locked and has no study material yet.")}</p>
            <div className="mt-3">
              <Button asChild variant="secondary">
                <Link href="/express">{t("Back to Express Learn")}</Link>
              </Button>
            </div>
          </StudyAlert>
        </section>
      </div>
    );
  }

  const settled = loadedState?.key === stateKey ? loadedState.value : null;

  if (!settled) {
    return (
      <div className={cn("world-player", classNames)} data-world-screen="loading" role="status" aria-label={t("Loading Express Learn")}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }

  if (settled.kind === "load-error") {
    return (
      <div className={cn("world-player", classNames)} data-world-screen="error">
        <header className="world-player-header">
          <Button asChild variant="ghost" size="icon">
            <Link href={regionHref} transitionTypes={["world-out"]} aria-label={t("Back to region")}>
              <CloseIcon aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <section className="world-player-stage">
          <StudyAlert variant="error">
            <p className="m-0">{t(settled.message)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setReloadCount((c) => c + 1)}>
                {t("Retry")}
              </Button>
              <Button asChild variant="ghost">
                <Link href={regionHref} transitionTypes={["world-out"]}>{t("Back to region")}</Link>
              </Button>
            </div>
          </StudyAlert>
        </section>
      </div>
    );
  }

  if (settled.kind === "not-found" || !content) {
    return (
      <div className={cn("world-player", classNames)} data-world-screen="error">
        <header className="world-player-header">
          <Button asChild variant="ghost" size="icon">
            <Link href={regionHref} transitionTypes={["world-out"]} aria-label={t("Back to region")}>
              <CloseIcon aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <section className="world-player-stage">
          <StudyAlert variant="error">
            <p className="m-0">{t(settled.kind === "not-found" ? settled.message : "This region has no study material yet.")}</p>
            <div className="mt-3">
              <Button asChild variant="secondary">
                <Link href={regionHref} transitionTypes={["world-out"]}>{t("Back to region")}</Link>
              </Button>
            </div>
          </StudyAlert>
        </section>
      </div>
    );
  }

  return (
    <DevicePronunciationProvider scope={routeKey}>
      {settled.kind === "ready-level" && route.kind === "level" ? (
        <LevelPlayer
          key={settled.nodeId}
          region={content}
          words={data.words}
          castById={castById}
          planetId={route.planetId}
          order={route.order}
          levelIndex={route.index}
          lessonHref={data.region.lessonId ? lessonPath(data.region.lessonId) : null}
          soundEnabled={soundEnabled}
          existingNode={settled.existingNode}
          initialStepIndex={settled.initialStepIndex}
          initialMisses={settled.initialMisses}
          className={classNames}
        />
      ) : settled.kind === "ready-paper" ? (
        <PaperPlayer
          key={settled.nodeId}
          region={content}
          words={data.words}
          planetId={route.planetId}
          planetTitle={data.planet.title}
          order={route.order}
          soundEnabled={soundEnabled}
          initialSession={settled.paperSession}
          className={classNames}
        />
      ) : null}
    </DevicePronunciationProvider>
  );
}
