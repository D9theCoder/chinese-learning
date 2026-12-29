import "server-only";
import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { object, records, text } from "./content";
import { resolveInsideRoot } from "./helpers";
import type { LessonCorpus } from "./lesson.generated";
import { sectionAudioOf } from "./section-audio";

const recordingPath = /^assets\/audio\/[a-z0-9-]+\/lesson-\d{2}\/[0-9-]+\.mp3$/u;

/** The corpus-relative recording of one section, or null when the corpus names none. */
export function recordingUri(section: unknown): string | null {
  const audio = object(sectionAudioOf(object(section).content));
  const uri = text(audio.asset_uri);
  return audio.available === true && uri && recordingPath.test(uri) ? uri : null;
}

/** The recording's file, or null when it is not on this machine: recordings are private and not in Git. */
export async function recordingFile(root: string, uri: string): Promise<string | null> {
  try {
    return await resolveInsideRoot(root, uri, "Recording is outside the corpus root");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Marks recordings that are not on this machine as unavailable, so the reader offers the device voice instead. */
export async function withMountedRecordings(root: string, lesson: LessonCorpus): Promise<LessonCorpus> {
  const sections = await Promise.all(
    lesson.sections.map(async (section) => {
      const uri = recordingUri(section);
      if (!uri) return section;
      const mounted = await access(resolve(root, uri)).then(() => true, () => false);
      if (mounted) return section;
      const unavailable = (audio: unknown) => ({ ...object(audio), available: false });
      const content = section.content.audio
        ? { audio: unavailable(section.content.audio) }
        : { exercises: records(section.content.exercises).map((exercise) => (exercise.audio ? { ...exercise, audio: unavailable(exercise.audio) } : exercise)) };
      return { ...section, content: { ...section.content, ...content } };
    }),
  );
  return { ...lesson, sections };
}

/** One byte range of a request, `"invalid"` when it cannot be satisfied, or null for the whole file. */
export function readRange(header: string | null, size: number): { start: number; end: number } | "invalid" | null {
  const match = header ? /^bytes=(\d*)-(\d*)$/u.exec(header.trim()) : null;
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? "invalid" : { start, end };
}
