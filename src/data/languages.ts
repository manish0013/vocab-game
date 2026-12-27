import type { LanguagePack } from "../game/types";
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
