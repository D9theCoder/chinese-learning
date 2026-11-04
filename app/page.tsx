import { getRepository } from "@/lib/corpus/repository.server";
import { requestLanguage } from "@/lib/i18n/server";
import { StudyHome } from "@/components/home/StudyHome";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your study space" };
export default async function HomePage() {
  const repository = await getRepository();
  return <StudyHome lessons={await repository.listLessons(await requestLanguage())} />;
}
