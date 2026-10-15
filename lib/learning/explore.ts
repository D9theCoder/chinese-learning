/**
 * Picks the lessons Home offers to explore, relative to the current lesson.
 *
 * Shows the next lessons after the current one. Near the end of the book, the
 * remaining slots are filled with the nearest preceding lessons. The current
 * lesson is never repeated, no lesson appears twice, and nothing is invented:
 * with fewer lessons available, fewer are returned. The result stays in source
 * order.
 */
export function exploreWindow<T>(lessons: readonly T[], currentIndex: number, size = 3): T[] {
  if (currentIndex < 0 || currentIndex >= lessons.length || size < 1) return [];
  const others = lessons.map((_, index) => index).filter((index) => index !== currentIndex);
  const after = others.filter((index) => index > currentIndex).slice(0, size);
  const before = others.filter((index) => index < currentIndex).reverse();
  const chosen = [...after];
  for (const index of before) {
    if (chosen.length >= size) break;
    chosen.push(index);
  }
  return chosen.sort((a, b) => a - b).map((index) => lessons[index]);
}
