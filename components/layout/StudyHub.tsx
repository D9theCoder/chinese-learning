"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon, type IconName } from "@/components/layout/Icon";
import { db } from "@/lib/storage/db.client";
import { isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { matchesDestination, mobileDestinations } from "@/lib/navigation/destinations";

const hubs = {
  learn: {
    title: "Learn",
    description: "Follow the textbook or explore a little at a time.",
    entries: [
      { title: "Textbook lessons", description: "Read each lesson, with vocabulary, grammar, and exercises in context.", href: "/lessons", icon: "book" },
      { title: "Express Learn", description: "Explore word lists, grammar, and everyday topics in short sessions.", href: "/express", icon: "express" },
    ],
  },
  practice: {
    title: "Practice",
    description: "Work on your strokes or put your vocabulary to the test.",
    entries: [
      { title: "Handwriting", description: "Practice Chinese characters, one stroke at a time.", href: "/writing", icon: "pen" },
      { title: "Quiz", description: "Play with flash cards, fill in the blanks, and multiple choice.", href: "/quiz", icon: "quiz" },
    ],
  },
} satisfies Record<string, {
  title: string;
  description: string;
  entries: { title: string; description: string; href: string; icon: IconName }[];
}>;

export function StudyHub({ kind }: { kind: keyof typeof hubs }) {
  const hub = hubs[kind];
  const recent = useLiveQuery(async () => {
    try {
      const group = mobileDestinations.find((item) => item.href === `/${kind}`)!;
      const saved = await db.studyDestinations.orderBy("updatedAt").reverse().toArray();
      return saved.find((entry) => isStudyPath(entry.href) && matchesDestination(new URL(entry.href, "https://study.invalid").pathname, group)) ?? null;
    } catch { return "unavailable" as const; }
  }, [kind]);

  return (
    <>
      <div className="page-intro">
        <h1>{hub.title}</h1>
        <p>{hub.description}</p>
      </div>
      <Card className="study-hub-menu">
        <nav aria-label={`${hub.title} activities`}>
          {hub.entries.map((entry) => (
            <Link className="study-hub-row" href={entry.href} key={entry.href}>
              <Icon name={entry.icon} size={26} />
              <span className="study-hub-copy">
                <span className="study-hub-title">{entry.title}</span>
                <span>{entry.description}</span>
              </span>
              <Icon name="next" size={20} />
            </Link>
          ))}
        </nav>
      </Card>
      {recent === "unavailable" ? (
        <StudyAlert variant="error">Your saved place could not be read. You can still choose an activity above.</StudyAlert>
      ) : recent ? (
        <section className="study-hub-resume" aria-labelledby="hub-resume-title">
          <h2 id="hub-resume-title">Pick up where you left off</h2>
          <p>{recent.label}</p>
          <Button asChild><Link href={resumeStudyHref(recent.href)}>Continue {kind === "learn" ? "learning" : "handwriting"}<Icon name="arrow" /></Link></Button>
        </section>
      ) : null}
    </>
  );
}
