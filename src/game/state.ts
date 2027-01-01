import type {
  AttemptOutcome,
  Chapter,
  LangCode,
  LangProgress,
  SpacedInterval,
  Word,
  WordState,
  WordStates,
} from "./types";

const STORAGE_V1_PREFIX = "vocab_game_states_v1_";
const STORAGE_V2_PREFIX = "vocab_game_states_v2_";
const LEGACY_SINGLE_KEY = "vocab_game_states_v1";

/** Mastery (old "2 in a row") drives chapter completion — unchanged from v0.2. */
const MASTERY_STREAK = 2;
export const CHAPTER_COMPLETE_PCT = 80;
/** Max attempts kept per word for Achilles' Heels eligibility checks. */
export const MAX_ATTEMPTS_HISTORY = 5;

function v1Key(code: LangCode): string {
  return STORAGE_V1_PREFIX + code;
}
function v2Key(code: LangCode): string {
  return STORAGE_V2_PREFIX + code;
}

function allWordsIn(chapters: Chapter[]): Word[] {
  return chapters.flatMap((c) => c.words);
}

function freshWordState(id: string): WordState {
  return {
    id,
    status: "new",
    streak: 0,
    seen: 0,
    typedCorrect: false,
    interval: 0,
    dueAtSession: null,
    attempts: [],
    nurseryAdded: false,
  };
}

/** Fill in any missing fields on an existing saved state with safe defaults. */
function hydrateWordState(saved: Partial<WordState>, id: string): WordState {
  const base = freshWordState(id);
  return {
    ...base,
    ...saved,
    id,
    attempts: Array.isArray(saved.attempts)
      ? (saved.attempts as AttemptOutcome[]).slice(-MAX_ATTEMPTS_HISTORY)
      : [],
    interval: isValidInterval(saved.interval) ? saved.interval : 0,
    dueAtSession:
      typeof saved.dueAtSession === "number" ? saved.dueAtSession : null,
    typedCorrect: saved.typedCorrect === true,
    nurseryAdded: saved.nurseryAdded === true,
  };
}

function isValidInterval(v: unknown): v is SpacedInterval {
  return v === 0 || v === 1 || v === 3 || v === 7 || v === 16 || v === 35;
}

function hydrateWordStates(
  saved: Record<string, Partial<WordState>>,
  words: Word[],
): WordStates {
  const states: WordStates = {};
  for (const w of words) {
    const s = saved[w.id];
    states[w.id] = s ? hydrateWordState(s, w.id) : freshWordState(w.id);
  }
  return states;
}

/**
 * Load progress. Handles three storage shapes in order of preference:
 *   1. v2 (LangProgress with optional v0.3 fields) — most recent
 *   2. v1 (flat WordStates) — pre-multi-language shape
 *   3. Legacy single key (pre-multi-language) — migrated to v1 if it exists
 * Missing v0.3 fields (typedCorrect, interval, dueAtSession, attempts,
 * nurseryAdded, sessionCounter, points) are filled with safe defaults.
 */
export function loadProgress(
  chapters: Chapter[],
  langCode: LangCode,
): LangProgress {
  const words = allWordsIn(chapters);
  try {
    const rawV2 = localStorage.getItem(v2Key(langCode));
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<LangProgress>;
      return {
        wordStates: hydrateWordStates(
          (parsed.wordStates ?? {}) as Record<string, Partial<WordState>>,
          words,
        ),
        currentChapter: parsed.currentChapter ?? 1,
        sessionCounter:
          typeof parsed.sessionCounter === "number" ? parsed.sessionCounter : 0,
        points: typeof parsed.points === "number" ? parsed.points : 0,
      };
    }
    let rawV1 = localStorage.getItem(v1Key(langCode));
    if (!rawV1 && langCode === "hi") {
      rawV1 = localStorage.getItem(LEGACY_SINGLE_KEY);
      if (rawV1) localStorage.removeItem(LEGACY_SINGLE_KEY);
    }
    if (rawV1) {
      const legacyStates = JSON.parse(rawV1) as Record<
        string,
        Partial<WordState>
      >;
      const progress: LangProgress = {
        wordStates: hydrateWordStates(legacyStates, words),
        currentChapter: 1,
        sessionCounter: 0,
        points: 0,
      };
      localStorage.setItem(v2Key(langCode), JSON.stringify(progress));
      localStorage.removeItem(v1Key(langCode));
      return progress;
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    wordStates: hydrateWordStates({}, words),
    currentChapter: 1,
    sessionCounter: 0,
    points: 0,
  };
}

export function saveProgress(
  progress: LangProgress,
  langCode: LangCode,
): void {
  try {
    localStorage.setItem(v2Key(langCode), JSON.stringify(progress));
  } catch {
    // quota / private browsing — ignore
  }
}

export function resetProgress(langCode: LangCode): void {
  try {
    localStorage.removeItem(v2Key(langCode));
  } catch {
    // ignore
  }
}

/** Advance the spaced-repetition rung on a correct answer at or past its due session. */
function nextInterval(i: SpacedInterval): SpacedInterval {
  switch (i) {
    case 0:
      return 1;
    case 1:
      return 3;
    case 3:
      return 7;
    case 7:
      return 16;
    case 16:
      return 35;
    case 35:
      return 35;
  }
}

function pushAttempt(
  prev: AttemptOutcome[],
  outcome: AttemptOutcome,
): AttemptOutcome[] {
  const next = [...prev, outcome];
  if (next.length > MAX_ATTEMPTS_HISTORY) next.shift();
  return next;
}

/**
 * Apply an answer to a word's state.
 *
 * `currentSession` is the session counter of the session this answer belongs to.
 * `typedInTarget` is true when the user produced the target-language script
 * correctly (not just picked it from options) — required for "learned" and
 * "mastered" progression.
 */
export function applyAnswer(
  state: WordState,
  correct: boolean,
  currentSession: number,
  typedInTarget: boolean = false,
): WordState {
  const next: WordState = {
    ...state,
    seen: state.seen + 1,
    attempts: pushAttempt(state.attempts, correct ? "correct" : "wrong"),
  };

  if (correct) {
    next.streak = state.streak + 1;
    if (next.streak >= MASTERY_STREAK) next.status = "mastered";
    else if (state.status === "new") next.status = "learning";

    if (typedInTarget) next.typedCorrect = true;

    // Spaced-repetition advancement only fires at or after the word's due session.
    // Regular-session re-tests outside the schedule don't over-promote.
    if (state.dueAtSession === null || currentSession >= state.dueAtSession) {
      next.interval = nextInterval(state.interval);
      next.dueAtSession = currentSession + next.interval;
    }
  } else {
    next.streak = 0;
    if (state.status !== "new") next.status = "learning";
    // Wrong answer resets the ladder to rung 1 — retest next session.
    next.interval = 1;
    next.dueAtSession = currentSession + 1;
  }

  return next;
}

/** Spec's "learned": practiced (2 in a row) AND typed correctly at least once. */
export function isLearned(ws: WordState): boolean {
  return ws.status === "mastered" && ws.typedCorrect;
}

/**
 * Spec's "mastered": survived the 35-session review rung AND typed correctly.
 * This is stricter than `isLearned` and drives the "Mastered N/1000" header bar.
 */
export function isFullyMastered(ws: WordState): boolean {
  return ws.interval >= 35 && ws.typedCorrect;
}

// ─── Chapter-level aggregates ─────────────────────────────────────────────────

/** Count of chapter words at internal `mastered` status — drives chapter completion. */
export function chapterMasteredCount(
  chapter: Chapter,
  states: WordStates,
): number {
  return chapter.words.filter((w) => states[w.id]?.status === "mastered")
    .length;
}

export function chapterMasteryPct(
  chapter: Chapter,
  states: WordStates,
): number {
  if (chapter.words.length === 0) return 0;
  return (chapterMasteredCount(chapter, states) / chapter.words.length) * 100;
}

export function isChapterComplete(
  chapter: Chapter,
  states: WordStates,
): boolean {
  return chapterMasteryPct(chapter, states) >= CHAPTER_COMPLETE_PCT;
}

// ─── Exercise-level aggregates ────────────────────────────────────────────────

export function totalMastered(
  chapters: Chapter[],
  states: WordStates,
): number {
  return chapters.reduce((sum, c) => sum + chapterMasteredCount(c, states), 0);
}

export function totalLearned(
  chapters: Chapter[],
  states: WordStates,
): number {
  return chapters.reduce(
    (sum, c) =>
      sum + c.words.filter((w) => isLearned(states[w.id] ?? freshWordState(w.id))).length,
    0,
  );
}

export function totalFullyMastered(
  chapters: Chapter[],
  states: WordStates,
): number {
  return chapters.reduce(
    (sum, c) =>
      sum +
      c.words.filter((w) =>
        isFullyMastered(states[w.id] ?? freshWordState(w.id)),
      ).length,
    0,
  );
}

export function totalWordCount(chapters: Chapter[]): number {
  return chapters.reduce((sum, c) => sum + c.words.length, 0);
}
