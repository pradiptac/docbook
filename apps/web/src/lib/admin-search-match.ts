/** Lower case without accents, "&" and punctuation, so "Q&A" and "q a" meet. */
export function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** 0: no match. Every word must be found; a match in the name beats one in the extra words. */
export function matchScore(query: string, label: string, extra = ""): number {
  const words = plain(query).split(" ").filter(Boolean);
  if (!words.length) return 0;
  const name = plain(label);
  const starts = ` ${name}`;
  const rest = ` ${plain(extra)}`;
  let score = 0;
  for (const word of words) {
    if (starts.includes(` ${word}`)) score += 10;
    else if (word.length > 2 && name.includes(word)) score += 5;
    else if (rest.includes(` ${word}`)) score += 2;
    else return 0;
  }
  const whole = words.join(" ");
  if (name === whole) score += 40;
  else if (name.startsWith(whole)) score += 20;
  return score;
}

/** The items that match, best first; equal ones keep their order. */
export function bestMatches<T>(items: T[], query: string, text: (item: T) => [label: string, extra?: string], limit: number): T[] {
  return items
    .map((item, i) => ({ item, i, score: matchScore(query, ...text(item)) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.item);
}
