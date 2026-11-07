import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";
import { recordIdPatterns } from "@/lib/corpus/ids";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> },
) {
  const { itemId } = await context.params;
  if (!recordIdPatterns.item.test(itemId))
    return NextResponse.json(
      { error: "Invalid canonical item ID." },
      { status: 400 },
    );
  try {
    const repository = await getRepository();
    const item = await repository.getItem(itemId, await requestLanguage(request));
    if (!item)
      return NextResponse.json(
        { error: "Source item not found." },
        { status: 404 },
      );
    return NextResponse.json(await repository.envelope(item, {}), {
      headers: privateHeaders,
    });
  } catch (error) {
    return apiError(error);
  }
}
