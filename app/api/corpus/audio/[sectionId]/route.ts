import { readFile } from "node:fs/promises";
import { corpusJson, corpusRoute } from "@/lib/corpus/api.server";
import { readRange, recordingFile, recordingUri } from "@/lib/corpus/audio.server";
import { itemIdPattern } from "@/lib/corpus/ids";
import { corpusRoot, getLibrary } from "@/lib/corpus/repository.server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The textbook recording of one section. The path comes from the corpus, never from the request. */
export async function GET(request: Request, context: { params: Promise<{ sectionId: string }> }) {
  const { sectionId } = await context.params;
  if (!itemIdPattern.test(sectionId)) return corpusJson({ error: "Invalid canonical section ID." }, 400);
  return corpusRoute(async () => {
    const uri = recordingUri(await (await getLibrary()).getItem(sectionId));
    const file = uri ? await recordingFile(corpusRoot, uri) : null;
    if (!file) return corpusJson({ error: "This recording is not mounted." }, 404);
    const data = await readFile(file);
    const headers = {
      "Content-Type": "audio/mpeg",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    };
    // Safari plays audio only from a server that answers range requests.
    const range = readRange(request.headers.get("range"), data.length);
    if (range === "invalid")
      return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${data.length}` } });
    if (!range) return new NextResponse(data, { headers: { ...headers, "Content-Length": String(data.length) } });
    return new NextResponse(data.subarray(range.start, range.end + 1), {
      status: 206,
      headers: {
        ...headers,
        "Content-Length": String(range.end - range.start + 1),
        "Content-Range": `bytes ${range.start}-${range.end}/${data.length}`,
      },
    });
  });
}
