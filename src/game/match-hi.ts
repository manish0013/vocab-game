/**
 * Hindi answer matching for the English → Hindi typing slot.
 *
 * Simpler than Arabic: Devanagari doesn't have a separable vocalization layer
 * the way Arabic does. We compare the strings after trimming + normalizing
 * nukta variations (some words use composed vs decomposed forms).
 *
 * Tolerance uses the same length-based cap (0/1/2 typos). Damerau-Levenshtein
 * on code points — adjacent swap = 1 edit.
 *
 * Note: we don't yet guard against typos that form a different real Hindi word
 * (कम / काम etc.). That requires a Hindi dictionary; defer to a later stage.
 */

function normalize(s: string): string {
  return s.trim().normalize("NFC");
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function toleranceFor(length: number): number {
  if (length <= 3) return 0;
  if (length <= 7) return 1;
  return 2;
}

export function matchesHindi(input: string, expected: string): boolean {
  const i = normalize(input);
  const e = normalize(expected);
  if (i === e) return true;
  return damerauLevenshtein(i, e) <= toleranceFor(e.length);
}
