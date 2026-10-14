import "server-only";
import { NextResponse } from "next/server";
import { InvalidCorpusError } from "./schema-validation";

export function apiError(error: unknown) {
  console.error(
    "Corpus request failed",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    {
      error:
        error instanceof InvalidCorpusError
          ? "This source record failed validation. Review the corpus report."
          : "The private corpus could not be read. Check its mount and retry.",
    },
    { status: 503 },
  );
}
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
