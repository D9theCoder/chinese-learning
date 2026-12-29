import { object, records, type SourceObject } from "./content";

const isRecord = (value: unknown): value is SourceObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** A section's printed track: on the section, or on its listening exercise. */
export function sectionAudioOf(content: unknown): SourceObject | undefined {
  const { audio, exercises } = object(content);
  if (isRecord(audio)) return audio;
  return records(exercises).map((exercise) => exercise.audio).find(isRecord);
}
