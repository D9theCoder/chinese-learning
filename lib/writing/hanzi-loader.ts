import { validGeometry, type Geometry } from "./geometry";
import { object, strings, text } from "@/lib/corpus/content";

export async function loadStrokeData(
  character: string,
  signal?: AbortSignal,
): Promise<{ data: Geometry; revision: string }> {
  if (!/^\p{Script=Han}$/u.test(character))
    throw new Error("Choose one Chinese character.");
  const response = await fetch("/hanzi-data/inventory.json", { signal });
  if (!response.ok)
    throw new Error(
      "Stroke data needs a connection. Load it while online and try again.",
    );
  const inventory = object(await response.json());
  if (!strings(inventory.supported).includes(character))
    throw new Error("No stroke geometry is available for this character.");
  const geometry = await fetch(
    `/hanzi-data/${encodeURIComponent(character)}.json`,
    { signal },
  );
  if (!geometry.ok)
    throw new Error("Stroke geometry could not be loaded. Retry while online.");
  const data: unknown = await geometry.json();
  if (!validGeometry(data))
    throw new Error("Stroke geometry failed validation.");
  return { data, revision: text(inventory.revision) ?? "unknown" };
}
