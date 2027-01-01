/**
 * Hindi answer matching.
 *
 *   Simple / Normal:
 *     - Trim + NFC-normalize.
 *     - Damerau-Levenshtein with length-based typo caps (same as English/Arabic).
 *     - Real-word guard: if the input is within tolerance AND is itself a
 *       different valid Hindi word (per the bundled Hindi dictionary), reject.
 *       This catches the कम/काम problem — one-letter swap but different meaning.
 *
 *   Hardcore:
 *     - Exact match after trim + NFC (no typo tolerance).
 *
 * Devanagari doesn't have a separable vocalization layer like Arabic, so we
 * compare directly on code points. Matras (vowel signs) and nuktas are part
 * of the identity.
 */

import type { DifficultyMode } from "./types";
import dict from "../data/hindi-dict.json";

const HINDI_DICT = new Set<string>(dict as string[]);

function normalize(s: string): string {
  return s.trim().normalize("NFC");
}

function isRealHindiWord(s: string): boolean {
  return HINDI_DICT.has(normalize(s));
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
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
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

export function matchesHindi(
  input: string,
  expected: string,
  mode: DifficultyMode = "simple",
  aliases: string[] = [],
): boolean {
  for (const alias of aliases) {
    if (matchesHindiAgainst(input, alias, mode)) return true;
  }
  return matchesHindiAgainst(input, expected, mode);
}

function matchesHindiAgainst(
  input: string,
  expected: string,
  mode: DifficultyMode,
): boolean {
  const i = normalize(input);
  const e = normalize(expected);
  if (i === e) return true;
  if (mode === "hardcore") return false;

  const distance = damerauLevenshtein(i, e);
  if (distance > toleranceFor(e.length)) return false;

  // Real-word guard: the input is a plausible typo in edit-distance terms,
  // but if it's itself a real Hindi word, it's probably a confusion not a typo.
  if (i !== e && isRealHindiWord(i)) return false;

  return true;
}
