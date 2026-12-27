import type { Word, WordState, WordStates, LangCode } from "./types";

const STORAGE_PREFIX = "vocab_game_states_v1_";
const LEGACY_SINGLE_KEY = "vocab_game_states_v1";
const MASTERY_STREAK = 2;

function keyFor(langCode: LangCode): string {
  return STORAGE_PREFIX + langCode;
}

export function loadStates(words: Word[], langCode: LangCode): WordStates {
  let saved: WordStates = {};
  try {
    let raw = localStorage.getItem(keyFor(langCode));
    // migrate the pre-multi-language single-key storage into the Hindi slot
    if (!raw && langCode === "hi") {
      const legacy = localStorage.getItem(LEGACY_SINGLE_KEY);
      if (legacy) {
        localStorage.setItem(keyFor(langCode), legacy);
        localStorage.removeItem(LEGACY_SINGLE_KEY);
        raw = legacy;
      }
    }
    if (raw) saved = JSON.parse(raw) as WordStates;
  } catch {
    saved = {};
  }
  const states: WordStates = {};
  for (const w of words) {
    states[w.id] = saved[w.id] ?? {
      id: w.id,
      status: "new",
      streak: 0,
      seen: 0,
    };
  }
  return states;
}

export function saveStates(states: WordStates, langCode: LangCode): void {
  try {
    localStorage.setItem(keyFor(langCode), JSON.stringify(states));
  } catch {
    // quota / private browsing — ignore
  }
}

export function resetStates(langCode: LangCode): void {
  try {
    localStorage.removeItem(keyFor(langCode));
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

export function masteryCount(states: WordStates): number {
  return Object.values(states).filter((s) => s.status === "mastered").length;
}
