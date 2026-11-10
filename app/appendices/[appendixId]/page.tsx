import Link from "next/link";
import { requestLanguage } from "@/lib/i18n/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getRepository } from "@/lib/corpus/repository.server";
import { SourceContent } from "@/components/source/SourceContent";
import { SourceDetails } from "@/components/source/SourceDetails";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { T } from "@/components/ui/T";
export const dynamic = "force-dynamic";
const readAppendix = cache(async (appendixId: string) => {
  const repository = await getRepository();
  const appendix = await repository.getAppendix(appendixId, await requestLanguage());
  if (!appendix) notFound();
  return appendix;
});
export async function generateMetadata({ params }: { params: Promise<{ appendixId: string }> }) {
  const appendix = await readAppendix((await params).appendixId);
  return { title: appendix.title.zh };
}
export default async function AppendixPage({ params }: { params: Promise<{ appendixId: string }> }) {
  const { appendixId } = await params;
  const appendix = await readAppendix(appendixId);
  return (
    <article className="max-w-225 reader">
      <Button asChild variant="link">
        <Link href="/lessons">
          <Icon name="back" />
          <T>Back to lessons</T>
        </Link>
      </Button>
      <h1 lang="zh-Hans">{appendix.title.zh}</h1>
      <p>{appendix.title.en}</p>
      <Alert variant={appendix.completeness === "partial" ? "warning" : "info"}>
        {appendix.completeness === "partial" ? (
          <T>Partial appendix: the supplied source ends after this page. The remaining summary is not included.</T>
        ) : (
          <T>Complete appendix as recorded in the source.</T>
        )}
      </Alert>
      <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5">
        <SourceContent value={appendix.content} context={appendix.title.zh} />
        <SourceDetails source={appendix.source} verification={appendix.verification} id={appendix.id} />
      </Card>
    </article>
  );
}
