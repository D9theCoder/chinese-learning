import { getLibrary } from "@/lib/corpus/repository.server";
import { listCopybook } from "@/lib/corpus/copybook.server";
import { requestLanguage } from "@/lib/i18n/server";
import { StudyHome } from "@/components/home/StudyHome";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your study space" };
export default async function HomePage() {
  const [library, language] = await Promise.all([getLibrary(), requestLanguage()]);
  const [lessons, copybook] = await Promise.all([library.listLessons(language), listCopybook(library, language)]);
  return <StudyHome lessons={lessons} copybook={copybook} />;
}
