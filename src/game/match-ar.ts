/**
 * Arabic answer matching.
 *
 * Two modes, selected by the `mode` arg.
 *
 *   Simple / Normal (spec §3.2):
 *     - Strip diacritics from both sides. Compare letters only.
 *     - Letter distinctions are HARD: ة ↔ ه, أ/إ ↔ ا, ى ↔ ي are never treated
 *       as equivalent, even within the typo-tolerance window. If stripped
 *       strings match after collapsing those pairs but don't match before
 *       collapsing, the answer is rejected on principle.
 *     - Otherwise use Damerau-Levenshtein with length-based typo caps
 *       (same 0/1/2 schedule as English).
 *
 *   Hardcore (spec §3.3, tightened v0.3):
 *     - Letters AND full vocalization must match exactly.
 *     - Final sukūn is optional — the one equivalence we accept. Other
 *       equivalences (sukūn on long vowels, tanwīn placement, hamzat al-waṣl)
 *       are not implemented yet.
 *     - We never expect ḍammatayn (ـٌ) on nouns — our deck deliberately omits
 *       it per decision A1. A user typing it won't be penalized (stripped as
 *       noise); omitting it is expected.
 */

import type { DifficultyMode } from "./types";

// Arabic combining marks / tatweel: fatha, kasra, damma, sukun, shadda,
// tanwin variants, superscript alif, tatweel kashida. Covers U+064B..U+0652,
// U+0653..U+065F, U+0670 (superscript alif), U+0640 (tatweel).
const DIACRITICS = /[ً-ْٓ-ٰٟـ]/g;

// Hard-distinction pairs: collapsing these changes meaning. Used to detect
// swaps that look like typos but are actually wrong letters.
const HARD_COLLAPSE_MAP: Record<string, string> = {
  "ة": "ه",
  "أ": "ا",
  "إ": "ا",
  "ى": "ي",
};

// Final ḍammatayn on nouns — we don't expect it, so strip it from user input
// in both modes.
const DAMMATAYN = /ٌ/g;

function stripDiacritics(s: string): string {
  return s.normalize("NFC").replace(DAMMATAYN, "").replace(DIACRITICS, "").trim();
}

function hardCollapse(s: string): string {
  let out = "";
  for (const ch of s) {
    out += HARD_COLLAPSE_MAP[ch] ?? ch;
  }
  return out;
}

function stripTrailingSukun(s: string): string {
  return s.replace(/ْ$/, "");
}

/** Hardcore normalization: keep diacritics but accept an omitted final sukūn. */
function hardcoreNormalize(s: string): string {
  return stripTrailingSukun(s.normalize("NFC").replace(DAMMATAYN, "").trim());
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

/**
 * @param input   what the user typed
 * @param expected  the reference target (vocalized Arabic from the deck)
 * @param mode    "simple" = diacritic-tolerant, "hardcore" = exact vocalization
 * @param aliases optional extra accepted target strings (per-word overrides)
 */
export function matchesArabic(
  input: string,
  expected: string,
  mode: DifficultyMode = "simple",
  aliases: string[] = [],
): boolean {
  // accepted_aliases: any alias passing under the same mode counts.
  for (const alias of aliases) {
    if (matchesArabicAgainst(input, alias, mode)) return true;
  }
  return matchesArabicAgainst(input, expected, mode);
}

function matchesArabicAgainst(
  input: string,
  expected: string,
  mode: DifficultyMode,
): boolean {
  if (mode === "hardcore") {
    const i = hardcoreNormalize(input);
    const e = hardcoreNormalize(expected);
    return i === e;
  }

  // simple mode
  const i = stripDiacritics(input);
  const e = stripDiacritics(expected);
  if (i === e) return true;

  // If the only differences are hard-distinction letters (ة↔ه etc.), the spec
  // says those are mistakes — never tolerate them as typos.
  if (hardCollapse(i) === hardCollapse(e)) return false;

  return damerauLevenshtein(i, e) <= toleranceFor(e.length);
}

export function strippedArabic(s: string): string {
  return stripDiacritics(s);
}
