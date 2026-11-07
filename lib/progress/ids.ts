import { isCanonicalId } from "@/lib/corpus/ids";

const characterMarkPattern = /^character:\p{Script=Han}$/u;

/** Accepts canonical lesson/section/entry IDs and explicit Hanzi IDs. */
export function isStudyMarkId(value: string): boolean {
  return isCanonicalId(value) || characterMarkPattern.test(value);
}
