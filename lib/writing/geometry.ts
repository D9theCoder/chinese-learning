import { object } from "@/lib/corpus/content";
export type Geometry = {
  strokes: string[];
  medians: number[][][];
  radStrokes?: number[];
};
export function validGeometry(value: unknown): value is Geometry {
  const record = object(value);
  return (
    Array.isArray(record.strokes) &&
    record.strokes.length > 0 &&
    record.strokes.every((stroke) => typeof stroke === "string") &&
    Array.isArray(record.medians) &&
    record.medians.length === record.strokes.length &&
    record.medians.every(
      (line) =>
        Array.isArray(line) &&
        line.length >= 2 &&
        line.every(
          (point) =>
            Array.isArray(point) &&
            point.length === 2 &&
            point.every(
              (number) => typeof number === "number" && Number.isFinite(number),
            ),
        ),
    )
  );
}
