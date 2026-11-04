import Link from "next/link";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { getQuizSource } from "@/lib/quiz/source.server";
import { buildDeck, parseQuizConfig, quizHref } from "@/lib/quiz/deck";
import { chapterLabel, modeLabels } from "@/lib/quiz/labels";
import { QuizGame } from "@/components/quiz/QuizGame";
import { Button } from "@/components/ui/button";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
export const dynamic = "force-dynamic";

type Params = Promise<Record<string, string | string[] | undefined>>;
async function readConfig(searchParams: Params) {
  const lessons = await (await getRepository()).listLessons(await requestLanguage());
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
      <StudyEmpty>
        <h1><T>This quiz link is incomplete</T></h1>
        <p><T>Choose a game and chapters to start a new quiz.</T></p>
        <Button asChild>
          <Link href="/quiz"><T>Set up a quiz</T></Link>
        </Button>
      </StudyEmpty>
    );
  const deck = buildDeck(config, await getQuizSource(await requestLanguage()));
  const chapters = all ? ("all" as const) : config.chapters;
  return (
    <QuizGame
      config={config}
      deck={deck}
      chapters={chapters}
      href={quizHref({ ...config, chapters })}
      all={all}
    />
  );
}
