import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { parseLessonNumber } from "@/lib/corpus/ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ lessonNumber: string }> },
) {
  const { lessonNumber } = await context.params;
  const number = parseLessonNumber(lessonNumber);
  if (number === null)
    return NextResponse.json(
      { error: "Use a positive integer lesson number." },
      { status: 400 },
    );
  try {
    const repository = await getRepository();
    const lesson = await repository.getLesson(number, await requestLanguage(request));
    if (!lesson)
      return NextResponse.json(
        { error: "This lesson is not in the mounted corpus." },
        { status: 404 },
      );
    return NextResponse.json(
      await repository.envelope(lesson, {
        extraction_status: lesson.extraction.status,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
