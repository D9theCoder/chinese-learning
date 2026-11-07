import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { recordIdPatterns } from "@/lib/corpus/ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ sectionId: string }> },
) {
  const { sectionId } = await context.params;
  if (!recordIdPatterns.section.test(sectionId))
    return NextResponse.json({ error: "Invalid section ID." }, { status: 400 });
  try {
    const repository = await getRepository();
    const section = await repository.getSection(sectionId, await requestLanguage(request));
    if (!section)
      return NextResponse.json(
        { error: "Section not found." },
        { status: 404 },
      );
    return NextResponse.json(
      await repository.envelope(section, {
        verification: section.verification,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
