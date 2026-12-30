"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import { useT } from "@/lib/i18n/LanguageProvider";
import { db } from "@/lib/storage/db.client";
import { useAppPreferences } from "@/lib/storage/preferences";
import { summarizePractice } from "@/lib/writing/practice-stats";
import { routes } from "@/lib/navigation/routes";
import { isRemovedStudyPath, isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { learnHubDestination, mainDestinations, matchesDestination } from "@/lib/navigation/destinations";

type HubArtKind = "trace" | "choices" | "book" | "world";

const hubs = {
  learn: {
    title: "Learn",
    description: "Follow the textbook or explore a little at a time.",
    entries: [
      {
        title: "Textbook lessons",
        description: "The canonical textbook to read and look things up, with every section and exercise as printed.",
        href: routes.lessons,
        art: "book",
      },
      {
        title: "Express Learn",
        description: "Interactive step-by-step practice by lesson, grammar pattern, or word list with checks and study tips.",
        href: routes.express,
        art: "world",
      },
    ],
  },
  practice: {
    title: "Practice",
    description: "Work on your strokes or put your vocabulary to the test.",
    entries: [
      {
        title: "Handwriting",
        description: "Practice Chinese characters, one stroke at a time.",
        href: routes.writing,
        art: "trace",
      },
      {
        title: "Quiz",
        description: "Play with flash cards, fill in the blanks, and multiple choice.",
        href: routes.quiz,
        art: "choices",
      },
    ],
  },
} satisfies Record<
  string,
  {
    title: string;
    description: string;
    entries: { title: string; description: string; href: string; art: HubArtKind }[];
  }
>;

export function StudyHub({ kind }: { kind: keyof typeof hubs }) {
  const t = useT();
  const hub = hubs[kind];
  const writingGoal = useAppPreferences()?.writingGoal;
  const writing = useLiveQuery(async () => {
    try {
      const attempts = await db.writingAttempts.toArray();
      return attempts.length ? summarizePractice(attempts, new Date(), writingGoal) : null;
    } catch {
      return null;
    }
  }, [writingGoal]);
  const recent = useLiveQuery(async () => {
    try {
      const group = [learnHubDestination, ...mainDestinations].find((item) => item.href === routes[kind])!;
      const saved = await db.studyDestinations.orderBy("updatedAt").reverse().toArray();
      return (
        saved.find(
          (entry) =>
            isStudyPath(entry.href) &&
            !isRemovedStudyPath(entry.href) &&
            matchesDestination(new URL(entry.href, "https://study.invalid").pathname, group),
        ) ?? null
      );
    } catch {
      return "unavailable" as const;
    }
  }, [kind]);

  return (
    <>
      <div className="mb-4 md:mb-[30px]">
        <h1>{t(hub.title)}</h1>
        <p className="text-muted-foreground">{t(hub.description)}</p>
      </div>
      <nav className="hub-entries" aria-label={t("{title} activities", { title: t(hub.title) })}>
        {hub.entries.map((entry) => (
          <Link key={entry.href} href={entry.href} className="hub-entry">
            <HubArt art={entry.art} />
            <span className="hub-entry-title">{t(entry.title)}</span>
            <span>{t(entry.description)}</span>
            {entry.href === routes.writing && writing ? (
              <span className="hub-entry-note">
                {t("{today} of {goal} characters today", { today: writing.today, goal: writing.goal })}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
      {recent === "unavailable" ? (
        <StudyAlert variant="error">
          {t("Your saved place could not be read. You can still choose an activity above.")}
        </StudyAlert>
      ) : recent ? (
        <section className="mt-8" aria-labelledby="hub-resume-title">
          <h2 id="hub-resume-title" className="text-(length:--type-section)">
            {t("Pick up where you left off")}
          </h2>
          <p>{recent.label}</p>
          <Button asChild>
            <Link href={resumeStudyHref(recent.href)}>
              {kind === "learn" ? t("Continue learning") : t("Continue handwriting")}
              <Icon name="arrow" />
            </Link>
          </Button>
        </section>
      ) : null}
    </>
  );
}

/** Each activity shows the thing you do there: a sheet to trace, a line with its answer picked. */
function HubArt({ art }: { art: HubArtKind }) {
  if (art === "choices")
    return (
      <span className="hub-art hub-art-choices" lang="zh-Hans" aria-hidden="true">
        {["百", "买", "台", "种"].map((character) => (
          <span key={character} data-picked={character === "买" ? "" : undefined}>{character}</span>
        ))}
      </span>
    );
  return (
    <span className="hub-art hub-art-sheet trace-sheet trace-frame" lang="zh-Hans" aria-hidden="true">
      {{ trace: "写", book: "书", world: "世" }[art]}
    </span>
  );
}
