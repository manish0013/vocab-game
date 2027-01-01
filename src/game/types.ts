export type WordId = string;
export type LangCode = string;

export type ExerciseType = "vocabulary" | "grammar" | "reading";

export type DifficultyMode = "simple" | "hardcore";

export interface Word {
  id: WordId;
  en: string;
  target: string;
  romanized: string;
  /** Optional: extra English or target-language spellings that should be accepted as correct. */
  accepted_aliases?: string[];
}

export interface Chapter {
  id: string;
  number: number;
  words: Word[];
}

export interface Exercise {
  type: ExerciseType;
  chapters: Chapter[];
}

export interface LanguagePack {
  code: LangCode;
  name: string;
  native_name: string;
  speech_lang: string;
  direction?: "ltr" | "rtl";
  available: boolean;
  exercises: Exercise[];
}

/**
 * Internal status tracked per word. "mastered" here is the v0.2-era "2 in a row"
 * level that drives chapter completion — NOT the spec-aligned "typed + survived
 * 35-session review" which is surfaced via the derived isFullyMastered helper.
 */
export type Status = "new" | "learning" | "mastered";

/**
 * Spaced-repetition rungs in session units.
 *   0 = not on the ladder (new / learning words, or words freshly reset)
 *   1, 3, 7, 16, 35 = rungs. A word climbs on correct at its due session, drops to 1 on wrong.
 */
export type SpacedInterval = 0 | 1 | 3 | 7 | 16 | 35;

export type AttemptOutcome = "correct" | "wrong";

export interface WordState {
  id: WordId;
  status: Status;
  streak: number;
  seen: number;
  /** True once the user has typed the word correctly at least once (either direction). */
  typedCorrect: boolean;
  /** Current rung on the spaced repetition ladder. 0 = not scheduled. */
  interval: SpacedInterval;
  /** Session number this word is next due. null = no schedule (new, or already tested in current session). */
  dueAtSession: number | null;
  /** Last 5 attempt outcomes, newest last. Used by Achilles' Heels. */
  attempts: AttemptOutcome[];
  /** Manually added to the Vocabulary Nursery. */
  nurseryAdded: boolean;
}

export type Mode = "matching" | "mcq" | "reverse_type";

export type SessionKind = "normal" | "review" | "achilles" | "nursery";

export interface SessionSlot {
  wordIds: WordId[];
  mode: Mode;
  answered: boolean;
  correctIds: WordId[];
}

export interface Session {
  kind: SessionKind;
  chapterNumber: number;
  slots: SessionSlot[];
  currentIndex: number;
  startedAt: number;
}

export type WordStates = Record<WordId, WordState>;

export interface LangProgress {
  wordStates: WordStates;
  currentChapter: number;
  /** Total sessions played in this language+exercise, monotonic. Used as the session-unit clock. */
  sessionCounter: number;
  /** Cumulative points earned across all sessions. */
  points: number;
}
