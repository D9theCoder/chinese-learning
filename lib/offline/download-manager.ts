import { db, type LessonDownload } from "@/lib/storage/db.client";
import {
  object,
  records,
  strings,
  text,
  characters,
} from "@/lib/corpus/content";
import { validateLesson } from "@/lib/corpus/validation.generated";
import { validGeometry } from "@/lib/writing/geometry";

export class SourceRevisionChanged extends Error {
  constructor() {
    super(
      "A different source revision is available. Confirm replacement to keep your progress and update the downloaded text.",
    );
  }
}
export async function payloadHash(data: unknown) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return Array.from(new Uint8Array(digest), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}
export function lessonCharacters(lesson: LessonDownload["payload"]) {
  return [
    ...new Set(
      lesson.sections.flatMap((section) =>
        section.type === "vocabulary"
          ? records(section.content.entries).flatMap((entry) =>
              characters(text(entry.hanzi) ?? ""),
            )
          : section.type === "character_writing"
            ? records(section.content.practice_characters).flatMap((entry) =>
                characters(text(entry.character) ?? ""),
              )
            : [],
      ),
    ),
  ];
}
export async function offlineStatuses(downloads: readonly LessonDownload[]) {
  if (!downloads.length) return [];
  let shell = false;
  if (
    typeof caches !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.serviceWorker?.controller
  ) {
    const cache = await caches.open("chinese-learning-shell");
    const pages = await Promise.all(
      ["/study", "/writing"].map((url) => cache.match(url, { ignoreSearch: true })),
    );
    shell = pages.every(Boolean);
  }
  const required = downloads.map((download) => ({
    download,
    characters: lessonCharacters(download.payload),
  }));
  const keys = [...new Set(required.flatMap(({ download, characters }) =>
    download.strokeDataRevision
      ? characters.map((character) => `${download.strokeDataRevision}:${character}`)
      : [],
  ))];
  const inventory = await db.assetInventory.bulkGet(keys);
  const cached = new Set(
    inventory
      .filter(
        (asset) =>
          asset !== undefined &&
          asset.key === `${asset.revision}:${asset.character}` &&
          validGeometry(asset.data),
      )
      .map((asset) => asset!.key),
  );
  return required.map(({ download, characters }) => {
    const missing = characters.filter(
      (character) => !cached.has(`${download.strokeDataRevision}:${character}`),
    );
    return {
      shell,
      missing,
      ready: shell && validateLesson(download.payload),
      writingReady: shell && missing.length === 0,
    };
  });
}
export async function offlineStatus(download: LessonDownload) {
  return (await offlineStatuses([download]))[0];
}
export async function downloadLesson(
  number: number,
  options: {
    writing: boolean;
    replace?: boolean;
    signal?: AbortSignal;
    onProgress?: (message: string) => void;
  },
) {
  const response = await fetch(`/api/corpus/lessons/${number}`, {
    signal: options.signal,
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      "This lesson could not be downloaded. Check the connection and retry.",
    );
  const envelope = object(await response.json());
  if (!validateLesson(envelope.data) || envelope.data.lesson_number !== number)
    throw new Error("Downloaded lesson failed source validation.");
  const payload = envelope.data;
  const revision = text(envelope.corpus_revision);
  if (!revision || (await payloadHash(payload)) !== envelope.content_sha256)
    throw new Error("Downloaded lesson revision did not match its content.");
  const key = `${payload.book_id}:${payload.lesson_number}`;
  const existing = await db.lessonDownloads.get(key);
  if (existing && existing.corpusRevision !== revision && !options.replace)
    throw new SourceRevisionChanged();
  const eligible = lessonCharacters(payload);
  const available: string[] = [];
  const missing: string[] = [];
  let strokeRevision: string | null = null;
  options.onProgress?.("Saving the lesson text…");
  if (options.writing) {
    const inventoryResponse = await fetch("/hanzi-data/inventory.json", {
      signal: options.signal,
    });
    if (inventoryResponse.ok) {
      const inventory = object(await inventoryResponse.json());
      strokeRevision = text(inventory.revision) ?? null;
      const supported = new Set(strings(inventory.supported));
      // Bounded batches avoid holding one connection per character on phones.
      for (let start = 0; start < eligible.length; start += 4) {
        options.signal?.throwIfAborted();
        await Promise.all(
          eligible.slice(start, start + 4).map(async (character) => {
            if (!supported.has(character) || !strokeRevision) {
              missing.push(character);
              return;
            }
            const assetKey = `${strokeRevision}:${character}`;
            const cached = await db.assetInventory.get(assetKey);
            if (cached && validGeometry(cached.data)) {
              available.push(character);
              return;
            }
            try {
              const result = await fetch(
                `/hanzi-data/${encodeURIComponent(character)}.json`,
                { signal: options.signal },
              );
              if (!result.ok) throw new Error("Missing geometry");
              const data: unknown = await result.json();
              if (!validGeometry(data)) throw new Error("Invalid geometry");
              await db.assetInventory.put({
                key: assetKey,
                character,
                revision: strokeRevision,
                data,
              });
              available.push(character);
            } catch (error) {
              if (options.signal?.aborted) throw error;
              missing.push(character);
            }
          }),
        );
        options.onProgress?.(
          `Saved character data: ${Math.min(start + 4, eligible.length)} of ${eligible.length}`,
        );
      }
    } else missing.push(...eligible);
  } else missing.push(...eligible);
  const record: LessonDownload = {
    key,
    lessonId: payload.id,
    payload,
    corpusRevision: revision,
    contentHash: String(envelope.content_sha256),
    downloadedAt: new Date().toISOString(),
    strokeDataRevision: strokeRevision,
    availableCharacters: available.sort(),
    missingCharacters: missing.sort(),
  };
  await db.lessonDownloads.put(record);
  const status = await offlineStatus(record);
  options.onProgress?.(
    status.writingReady
      ? "Ready offline, including writing."
      : status.ready
        ? "Text ready offline. Some character data is not saved."
        : "Lesson saved. The offline app shell is not ready yet; open the app online and retry.",
  );
  return { record, status };
}
export async function deleteDownload(key: string) {
  await db.transaction(
    "rw",
    db.lessonDownloads,
    db.assetInventory,
    async () => {
      await db.lessonDownloads.delete(key);
      const remaining = await db.lessonDownloads.toArray();
      const needed = new Set(
        remaining.flatMap((download) =>
          download.availableCharacters.map(
            (character) => `${download.strokeDataRevision}:${character}`,
          ),
        ),
      );
      for (const asset of await db.assetInventory.toArray())
        if (!needed.has(asset.key)) await db.assetInventory.delete(asset.key);
    },
  );
}
