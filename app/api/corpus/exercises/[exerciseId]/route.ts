import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { recordIdPatterns } from "@/lib/corpus/ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ exerciseId: string }> },
) {
  const { exerciseId } = await context.params;
  if (!recordIdPatterns.exercise.test(exerciseId))
    return NextResponse.json(
      { error: "Invalid exercise ID." },
      { status: 400 },
    );
  try {
    const repository = await getRepository();
    const result = await repository.getExercise(exerciseId, await requestLanguage(request));
    if (!result)
      return NextResponse.json(
        { error: "Exercise not found." },
        { status: 404 },
      );
    return NextResponse.json(
      await repository.envelope(result, {
        answer_status: result.exercise.answer_status ?? null,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
