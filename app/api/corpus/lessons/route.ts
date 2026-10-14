import { NextResponse } from "next/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const repository = await getRepository();
    const lessons = await repository.listLessons();
    return NextResponse.json(
      await repository.envelope(lessons, { available_lessons: lessons.length }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
