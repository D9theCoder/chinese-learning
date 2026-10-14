import { NextResponse } from "next/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const repository = await getRepository();
    return NextResponse.json(
      {
        status: "ready",
        bookId: repository.book.id,
        lessons: repository.book.lessons.length,
        application: "chinese-learning",
        stage: "learning-prototype",
        corpusLocation: "private server filesystem",
      },
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
