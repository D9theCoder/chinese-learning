import { notFound } from "next/navigation";
import { getRepository } from "@/lib/corpus/repository.server";
import { SourceContent } from "@/components/lessons/SourceContent";
import { SourceDetails } from "@/components/lessons/SourceDetails";
export const dynamic = "force-dynamic";
export default async function AppendixPage({
  params,
}: {
  params: Promise<{ appendixId: string }>;
}) {
  const { appendixId } = await params;
  const repository = await getRepository();
  const appendix = await repository.getAppendix(appendixId);
  if (!appendix) notFound();
  return (
    <article className="reader">
      <a className="button button-ghost" href="/lessons">
        Back to lessons
      </a>
      <h1 lang="zh-Hans">{appendix.title.zh}</h1>
      <p>{appendix.title.en}</p>
      <p className="notice">
        {appendix.completeness === "partial"
          ? "Partial appendix: the supplied source ends after this page. The remaining summary is not included."
          : "Complete appendix as recorded in the source."}
      </p>
      <div className="panel">
        <SourceContent value={appendix.content} />
        <SourceDetails
          source={appendix.source}
          verification={appendix.verification}
          id={appendix.id}
        />
      </div>
    </article>
  );
}
