import { isRealEnglishWord } from "./dictionary";

/**
 * Fuzzy English answer matching for the reverse-type slot.
 *
 * Steps:
 *  1. Normalize: trim, lowercase, strip a leading "to " so verbs can be typed
 *     without the infinitive marker ("to go" accepts "go").
 *  2. Distance: Damerau-Levenshtein — counts an adjacent-letter swap as 1 edit
 *     (so "freind" → "friend" is one mistake, not two).
 *  3. Tolerance scales with expected length:
 *      <=3 chars → 0 typos (exact)
 *      4–7 chars → up to 1 typo
 *      8+ chars  → up to 2 typos
 *  4. Real-word guard: even within tolerance, if the user's answer is itself a
 *     different real English word ("monkey" vs expected "donkey"), reject.
 */

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/^to\s+/, "");
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  // dp[i][j] = distance between a[0..i-1] and b[0..j-1]
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      );
      // Transposition (adjacent swap)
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

export interface EnglishMatchOptions {
  /**
   * When English is the *studied* language (e.g. hi→en combination), the
   * matcher is strict: no typo tolerance, exact match required (after
   * normalize). English is the target of study, not a reference hint.
   * Default: false (English is the reference language).
   */
  strict?: boolean;
  /** Optional extra accepted answers (aliases, synonyms, spelling variants). */
  aliases?: string[];
}

export function matchesEnglish(
  input: string,
  expected: string,
  options: EnglishMatchOptions = {},
): boolean {
  const strict = options.strict === true;
  const aliases = options.aliases ?? [];

  for (const alias of aliases) {
    if (matchesEnglishAgainst(input, alias, strict)) return true;
  }
  return matchesEnglishAgainst(input, expected, strict);
}

function matchesEnglishAgainst(
  input: string,
  expected: string,
  strict: boolean,
): boolean {
  const i = normalize(input);
  const e = normalize(expected);
  if (i === e) return true;
  if (strict) return false;

  const distance = damerauLevenshtein(i, e);
  if (distance > toleranceFor(e.length)) return false;

  // Reject typos that form another real English word.
  if (!i.includes(" ")) {
    if (isRealEnglishWord(i)) return false;
  } else {
    // Multi-word (e.g. "paternal uncle"): reject if any changed token is a
    // real English word on its own.
    const iTokens = i.split(/\s+/);
    const eTokens = e.split(/\s+/);
    if (iTokens.length === eTokens.length) {
      for (let k = 0; k < iTokens.length; k++) {
        if (iTokens[k] !== eTokens[k] && isRealEnglishWord(iTokens[k])) {
          return false;
        }
      }
    }
  }

  return true;
}
