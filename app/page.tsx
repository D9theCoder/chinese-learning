import { getRepository } from "@/lib/corpus/repository.server";
import { StudyHome } from "@/components/home/StudyHome";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your study space" };
export default async function HomePage() {
  const repository = await getRepository();
  return <StudyHome lessons={await repository.listLessons()} />;
}
