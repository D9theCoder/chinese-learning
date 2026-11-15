/** Canonical Express Learn exercise destination for one textbook item. */
export function practiseHref(lessonNumber: number, recordId: string): string {
  return `/express/lessons/${lessonNumber}?item=${encodeURIComponent(recordId)}`;
}
