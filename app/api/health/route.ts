import { getRepository } from "@/lib/corpus/repository.server";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";

export const dynamic = "force-dynamic";
export async function GET() {
  return corpusRoute(async () => {
    const repository = await getRepository();
    return corpusJson({
      status: "ready",
      bookId: repository.book.id,
      lessons: repository.book.lessons.length,
      application: "chinese-learning",
      stage: "learning-prototype",
      corpusLocation: "private server filesystem",
    });
  });
}
