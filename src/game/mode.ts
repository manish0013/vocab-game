import type { DifficultyMode, LangCode } from "./types";

const PREFIX = "vocab_game_mode_v1_";

export function loadMode(langCode: LangCode): DifficultyMode {
  try {
    const raw = localStorage.getItem(PREFIX + langCode);
    if (raw === "hardcore") return "hardcore";
  } catch {
    // ignore
  }
  return "simple";
}

export function saveMode(langCode: LangCode, mode: DifficultyMode): void {
  try {
    localStorage.setItem(PREFIX + langCode, mode);
  } catch {
    // ignore
  }
}
