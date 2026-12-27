import type { LanguagePack, ExerciseType } from "../game/types";
import hindi from "./hindi.json";
import arabic from "./arabic.json";
import french from "./french.json";

export const LANGUAGES: LanguagePack[] = [
  hindi as LanguagePack,
  arabic as LanguagePack,
  french as LanguagePack,
];

export function getLanguage(code: string): LanguagePack | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

export interface ExerciseMeta {
  type: ExerciseType;
  name: string;
}

// Every exercise surfaces here. If a language pack doesn't declare it, the
// exercise picker renders it as "Coming soon".
export const ALL_EXERCISES: ExerciseMeta[] = [
  { type: "vocabulary", name: "Vocabulary" },
  { type: "grammar", name: "Grammar" },
  { type: "reading", name: "Reading" },
];
