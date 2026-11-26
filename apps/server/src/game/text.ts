const LETTER = /[\p{L}\p{N}]/u;

/** Lowercase, strip accents and collapse whitespace so "  Café " matches "cafe". */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** Letters and digits only: "McDonald's", "mc donalds" and "MCDONALDS" all become "mcdonalds". */
export function compact(text: string): string {
  return normalize(text).replace(/[^\p{L}\p{N}]/gu, "");
}

/** Every form of an answer we accept. "The North Face" also matches "North Face". */
export function answerKeys(answer: string): string[] {
  const keys = [compact(answer)];
  const withoutArticle = normalize(answer).replace(/^the /, "");
  if (withoutArticle !== normalize(answer)) keys.push(compact(withoutArticle));
  return keys.filter(Boolean);
}

export function isCorrectGuess(guess: string, accepted: readonly string[]): boolean {
  return accepted.includes(compact(guess));
}

/** One typo away from an accepted answer (only for answers long enough that this isn't a giveaway). */
export function isCloseGuess(guess: string, accepted: readonly string[]): boolean {
  const key = compact(guess);
  return accepted.some((answer) => answer.length >= 4 && editDistance(key, answer) === 1);
}

/** Levenshtein distance that also counts swapping two adjacent letters as one edit. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

/** Replace every unrevealed letter with "_", keeping spaces and punctuation visible. */
export function maskWord(word: string, revealed: ReadonlySet<number>): string {
  return [...word].map((char, i) => (LETTER.test(char) && !revealed.has(i) ? "_" : char)).join("");
}

export function letterIndexes(word: string): number[] {
  return [...word].flatMap((char, i) => (LETTER.test(char) ? [i] : []));
}

/** Number of letters that can be revealed without giving away more than a third of the name. */
export function maxLetterHints(word: string, requested: number): number {
  return Math.min(requested, Math.floor(letterIndexes(word).length / 3));
}

export function pickHiddenLetter(word: string, revealed: ReadonlySet<number>, random = Math.random): number | null {
  const hidden = letterIndexes(word).filter((i) => !revealed.has(i));
  return hidden.length ? hidden[Math.floor(random() * hidden.length)]! : null;
}
