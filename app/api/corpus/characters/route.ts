import { NextResponse } from "next/server";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { apiError, privateHeaders } from "@/lib/corpus/api.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const repository = await getRepository();
    const characters = await repository.listCharacters(await requestLanguage(request));
    return NextResponse.json(
      await repository.envelope(characters, {
        scope: "vocabulary",
        returned: characters.length,
      }),
      { headers: privateHeaders },
    );
  } catch (error) {
    return apiError(error);
  }
}
