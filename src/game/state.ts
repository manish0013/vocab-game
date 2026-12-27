import type {
  Word,
  WordState,
  WordStates,
  LangCode,
  Chapter,
  LangProgress,
} from "./types";

const STORAGE_V1_PREFIX = "vocab_game_states_v1_";
const STORAGE_V2_PREFIX = "vocab_game_states_v2_";
const LEGACY_SINGLE_KEY = "vocab_game_states_v1";

const MASTERY_STREAK = 2;
export const CHAPTER_COMPLETE_PCT = 80;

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
  return { id, status: "new", streak: 0, seen: 0 };
}

function hydrateWordStates(saved: WordStates, words: Word[]): WordStates {
  const states: WordStates = {};
  for (const w of words) {
    states[w.id] = saved[w.id] ?? freshWordState(w.id);
  }
  return states;
}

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
        wordStates: hydrateWordStates(parsed.wordStates ?? {}, words),
        currentChapter: parsed.currentChapter ?? 1,
      };
    }
    // Migrate v1 (flat WordStates) → v2 (LangProgress)
    let rawV1 = localStorage.getItem(v1Key(langCode));
    if (!rawV1 && langCode === "hi") {
      // pre-multi-language single key
      rawV1 = localStorage.getItem(LEGACY_SINGLE_KEY);
      if (rawV1) localStorage.removeItem(LEGACY_SINGLE_KEY);
    }
    if (rawV1) {
      const legacyStates = JSON.parse(rawV1) as WordStates;
      const progress: LangProgress = {
        wordStates: hydrateWordStates(legacyStates, words),
        currentChapter: 1,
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

export function applyAnswer(state: WordState, correct: boolean): WordState {
  const next: WordState = { ...state, seen: state.seen + 1 };
  if (correct) {
    next.streak = state.streak + 1;
    if (next.streak >= MASTERY_STREAK) {
      next.status = "mastered";
    } else if (state.status === "new") {
      next.status = "learning";
    }
  } else {
    next.streak = 0;
    if (state.status === "mastered") {
      next.status = "learning";
    } else if (state.status === "new") {
      next.status = "learning";
    }
  }
  return next;
}

export function chapterMasteredCount(
  chapter: Chapter,
  states: WordStates,
): number {
  return chapter.words.filter((w) => states[w.id]?.status === "mastered").length;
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

export function totalMastered(
  chapters: Chapter[],
  states: WordStates,
): number {
  return chapters.reduce((sum, c) => sum + chapterMasteredCount(c, states), 0);
}

export function totalWordCount(chapters: Chapter[]): number {
  return chapters.reduce((sum, c) => sum + c.words.length, 0);
}
