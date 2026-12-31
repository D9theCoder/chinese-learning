import { UserFacingError } from "@/lib/errors";
import { validGeometry, type Geometry } from "./geometry";
import { object, strings, text, isHanzi } from "@/lib/corpus/content";

export async function loadStrokeData(
  character: string,
  signal?: AbortSignal,
): Promise<{ data: Geometry; revision: string }> {
  if (!isHanzi(character))
    throw new UserFacingError("Choose one Chinese character.");
  const response = await fetch("/hanzi-data/inventory.json", { signal });
  if (!response.ok)
    throw new UserFacingError(
      "Stroke data needs a connection. Load it while online and try again.",
    );
  const inventory = object(await response.json());
  if (!strings(inventory.supported).includes(character))
    throw new UserFacingError("This character has no stroke data.");
  const geometry = await fetch(
    `/hanzi-data/${encodeURIComponent(character)}.json`,
    { signal },
  );
  if (!geometry.ok)
    throw new UserFacingError("Strokes could not be loaded. Reconnect and retry.");
  const data: unknown = await geometry.json();
  if (!validGeometry(data))
    throw new UserFacingError("The stroke data for this character is damaged.");
  return { data, revision: text(inventory.revision) ?? "unknown" };
}
