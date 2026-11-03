import Link from "next/link";
import { getRepository } from "@/lib/corpus/repository.server";
import { getQuizSource } from "@/lib/quiz/source.server";
import { buildDeck, parseQuizConfig, quizHref } from "@/lib/quiz/deck";
import { chapterLabel, modeLabels } from "@/lib/quiz/labels";
import { QuizGame } from "@/components/quiz/QuizGame";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { studyEmptyClass } from "@/components/ui/class-names";
export const dynamic = "force-dynamic";

type Params = Promise<Record<string, string | string[] | undefined>>;
async function readConfig(searchParams: Params) {
  const lessons = await (await getRepository()).listLessons();
  const params = await searchParams;
  const config = parseQuizConfig(
    params,
    lessons.map((lesson) => lesson.lesson_number),
  );
  return { config, all: params.chapters === "all" };
}

export async function generateMetadata({ searchParams }: { searchParams: Params }) {
  const { config, all } = await readConfig(searchParams);
  return {
    title: config ? `${modeLabels[config.mode]} · ${chapterLabel(config.chapters, all)} · Quiz` : "Quiz",
  };
}

export default async function Page({ searchParams }: { searchParams: Params }) {
  const { config, all } = await readConfig(searchParams);
  if (!config)
    return (
      <Empty className={studyEmptyClass}>
        <h1>This quiz link is incomplete</h1>
        <p>Choose a game and chapters to start a new quiz.</p>
        <Button asChild>
          <Link href="/quiz">Set up a quiz</Link>
        </Button>
      </Empty>
    );
  const deck = buildDeck(config, await getQuizSource());
  const chapters = all ? ("all" as const) : config.chapters;
  return (
    <QuizGame
      config={config}
      deck={deck}
      chapters={chapters}
      href={quizHref({ ...config, chapters })}
      chapterLabel={chapterLabel(config.chapters, all)}
    />
  );
}
