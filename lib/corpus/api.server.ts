import "server-only";
import { NextResponse } from "next/server";
import { privateHeaders } from "@/lib/http/private-headers";
import { InvalidCorpusError } from "./schema-validation";

export function corpusJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: privateHeaders });
}

export function apiError(error: unknown) {
  console.error(
    "Corpus request failed",
    error instanceof Error ? error.name : "UnknownError",
  );
  return corpusJson(
    {
      error:
        error instanceof InvalidCorpusError
          ? "This source record failed validation. Review the corpus report."
          : "The private corpus could not be read. Check its mount and retry.",
    },
    503,
  );
}

/** Runs corpus work and reports a thrown failure as the shared 503 envelope. */
export async function corpusRoute(
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return apiError(error);
  }
}
