import { requestLanguage } from "@/lib/i18n/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getRepository } from "@/lib/corpus/repository.server";
import { AppendixReader } from "./AppendixReader";
export const dynamic = "force-dynamic";
const readAppendix = cache(async (appendixId: string) => {
  const repository = await getRepository();
  const appendix = await repository.getAppendix(appendixId, await requestLanguage());
  if (!appendix) notFound();
  return appendix;
});
export async function generateMetadata({ params }: { params: Promise<{ appendixId: string }> }) {
  const appendix = await readAppendix((await params).appendixId);
  return {
    title: appendix.title.en ? `${appendix.title.zh} · ${appendix.title.en}` : appendix.title.zh,
  };
}
export default async function AppendixPage({ params }: { params: Promise<{ appendixId: string }> }) {
  const { appendixId } = await params;
  const appendix = await readAppendix(appendixId);
  return <AppendixReader appendix={appendix} />;
}
