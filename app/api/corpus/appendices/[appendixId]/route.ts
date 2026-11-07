import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { recordIdPatterns } from "@/lib/corpus/ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ appendixId: string }> },
) {
  const { appendixId } = await context.params;
  if (!recordIdPatterns.appendix.test(appendixId))
    return NextResponse.json(
      { error: "Invalid appendix ID." },
      { status: 400 },
    );
  try {
    const repository = await getRepository();
    const appendix = await repository.getAppendix(appendixId, await requestLanguage(request));
    if (!appendix)
      return NextResponse.json(
        { error: "This appendix is not in the mounted corpus." },
        { status: 404 },
      );
    return NextResponse.json(
      await repository.envelope(appendix, {
        completeness: appendix.completeness,
        verification: appendix.verification,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
