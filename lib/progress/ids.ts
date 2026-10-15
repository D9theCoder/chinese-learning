const studyMarkIdPattern =
  /^(?:dc2-ec1-[a-z0-9-]+|character:\p{Script=Han})(?![\s\S])/u;

/** Accepts canonical lesson/section/entry IDs and explicit Hanzi IDs. */
export function isStudyMarkId(value: string): boolean {
  return studyMarkIdPattern.test(value);
}
