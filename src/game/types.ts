export type WordId = string;
export type LangCode = string;

export interface Word {
  id: WordId;
  en: string;
  target: string;
  romanized: string;
}

export interface LanguagePack {
  code: LangCode;
  name: string;
  native_name: string;
  speech_lang: string;
  direction?: "ltr" | "rtl";
  available: boolean;
  words: Word[];
}

export type Status = "new" | "learning" | "mastered";

export interface WordState {
  id: WordId;
  status: Status;
  streak: number;
  seen: number;
}

export type Mode = "matching" | "mcq" | "hard_mcq";

export interface SessionSlot {
  wordIds: WordId[];
  mode: Mode;
  answered: boolean;
  correctIds: WordId[];
}

export interface Session {
  slots: SessionSlot[];
  currentIndex: number;
  startedAt: number;
}

export type WordStates = Record<WordId, WordState>;
