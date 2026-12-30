/** Cuts a line at the known words in it, longest word first. Joining the parts gives the line back. */
export function splitWords(line: string, words: readonly string[]): { text: string; word: boolean }[] {
  const known = [...new Set(words)].filter(Boolean).sort((a, b) => b.length - a.length);
  const parts: { text: string; word: boolean }[] = [];
  let plain = "";
  const flush = () => {
    if (plain) parts.push({ text: plain, word: false });
    plain = "";
  };
  for (let at = 0; at < line.length; ) {
    const word = known.find((candidate) => line.startsWith(candidate, at));
    if (word) {
      flush();
      parts.push({ text: word, word: true });
      at += word.length;
    } else {
      plain += line[at];
      at += 1;
    }
  }
  flush();
  return parts;
}
