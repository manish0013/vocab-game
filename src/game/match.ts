/**
 * Fuzzy English answer matching for the reverse-type slot.
 *
 * Normalize: lowercase, trim, drop a leading "to " so that verbs can be
 * answered without the infinitive marker ("to go" accepts "go").
 *
 * Tolerance: edit distance scales with expected length so very short answers
 * still require exact matches.
 *   - <=3 chars: 0 typos (exact)
 *   - 4–7 chars: up to 1 typo
 *   - 8+ chars:  up to 2 typos
 */

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/^to\s+/, "");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev: number[] = new Array(n + 1);
  let cur: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

function toleranceFor(length: number): number {
  if (length <= 3) return 0;
  if (length <= 7) return 1;
  return 2;
}

export function matchesEnglish(input: string, expected: string): boolean {
  const i = normalize(input);
  const e = normalize(expected);
  if (i === e) return true;
  return levenshtein(i, e) <= toleranceFor(e.length);
}
