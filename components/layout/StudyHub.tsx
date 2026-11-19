"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { useLiveQuery } from "dexie-react-hooks";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import type { IconName } from "@/lib/ui/icon-name";
import { useT } from "@/lib/i18n/LanguageProvider";
import { db } from "@/lib/storage/db.client";
import { routes } from "@/lib/navigation/routes";
import { isRemovedStudyPath, isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { learnHubDestination, matchesDestination, mobileDestinations } from "@/lib/navigation/destinations";

const hubs = {
  learn: {
    title: "Learn",
    description: "Follow the textbook or explore a little at a time.",
    entries: [
      {
        title: "Textbook lessons",
        description: "The canonical textbook to read and look things up, with every section and exercise as printed.",
        href: routes.lessons,
        icon: "book",
      },
      {
        title: "Express Learn",
        description: "Interactive step-by-step practice by lesson, grammar pattern, or word list with checks and study tips.",
        href: routes.express,
        icon: "express",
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
        icon: "pen",
      },
      {
        title: "Quiz",
        description: "Play with flash cards, fill in the blanks, and multiple choice.",
        href: routes.quiz,
        icon: "quiz",
      },
    ],
  },
} satisfies Record<
  string,
  {
    title: string;
    description: string;
    entries: { title: string; description: string; href: string; icon: IconName }[];
  }
>;

export function StudyHub({ kind }: { kind: keyof typeof hubs }) {
  const t = useT();
  const hub = hubs[kind];
  const recent = useLiveQuery(async () => {
    try {
      const group = [learnHubDestination, ...mobileDestinations].find((item) => item.href === routes[kind])!;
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
      <div className="mb-[30px]">
        <h1>{t(hub.title)}</h1>
        <p className="text-muted-foreground">{t(hub.description)}</p>
      </div>
      <Card className="block p-0 overflow-hidden @container">
        <nav aria-label={t("{title} activities", { title: t(hub.title) })}>
          {hub.entries.map((entry) => (
            <HubRow href={entry.href} key={entry.href}>
              <Icon name={entry.icon} size={26} className="flex-none text-primary" />
              <span className="grid flex-1 min-w-0 gap-1.5 [overflow-wrap:anywhere] @max-[18rem]:col-span-full @max-[18rem]:row-start-2">
                <span className="text-(length:--type-title) font-[650] text-primary">{t(entry.title)}</span>
                <span>{t(entry.description)}</span>
              </span>
              <Icon name="next" size={20} className={hubRowArrowClass} />
            </HubRow>
          ))}
        </nav>
      </Card>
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

/** The forward chevron leans 4px while its row is hovered; on narrow containers it sits beside the icon. */
const hubRowArrowClass =
  "flex-none text-primary transition-[transform] duration-(--motion-rise) ease-(--motion-ease-glide) group-hover:[transform:translateX(4px)] @max-[18rem]:col-start-2 @max-[18rem]:row-start-1";

function HubRow({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link data-icon-host="" className={cn("group flex items-center gap-4 min-h-[132px] p-6 no-underline border-b border-(color:--vocabulary-border) transition-[background-color,border-color,color,opacity,transform] duration-(--motion-feedback) ease-(--motion-ease-out) last:border-b-0 hover:bg-vocabulary-hover focus-visible:outline-offset-[-5px] active:[transform:scale(0.98)] max-xs:gap-3 max-xs:px-[18px] @max-[18rem]:grid @max-[18rem]:grid-cols-[minmax(0,1fr)_auto]", className)} {...props} />;
}
