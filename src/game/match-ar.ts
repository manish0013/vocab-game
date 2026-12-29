/**
 * Arabic answer matching for the English → Arabic typing slot (Hardcore mode).
 *
 * Normal-mode validation per spec section 3.2:
 *  - Strip all diacritics (ḥarakāt) from both the input and the expected form;
 *    compare letters only. User is free to include, omit, or get vocalization
 *    wrong without penalty.
 *  - Letter distinctions are preserved: alif variants (أ/ا/إ) are different;
 *    tāʾ marbūṭa (ة) is different from hāʾ (ه); yāʾ (ي) is different from
 *    alif maqṣūra (ى); hamza variants on wāw / yāʾ / alif are kept.
 *  - Within length-based typo caps (same thresholds as English), Damerau-
 *    Levenshtein distance counts an adjacent-letter swap as a single mistake.
 *
 * Hardcore-mode validation (full vocalization) is deferred to a later stage.
 */

// Arabic combining marks / tatweel: fatha, kasra, damma, sukun, shadda, tanwin
// variants, superscript alif, tatweel kashida.
const DIACRITICS = /[ً-ٰٟـ]/g;

function stripDiacritics(s: string): string {
  return s.normalize("NFC").replace(DIACRITICS, "").trim();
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

export function matchesArabic(input: string, expected: string): boolean {
  const i = stripDiacritics(input);
  const e = stripDiacritics(expected);
  if (i === e) return true;
  return damerauLevenshtein(i, e) <= toleranceFor(e.length);
}

export function strippedArabic(s: string): string {
  return stripDiacritics(s);
}
