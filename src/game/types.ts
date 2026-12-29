export type WordId = string;
export type LangCode = string;

export type ExerciseType = "vocabulary" | "grammar" | "reading";

export type DifficultyMode = "simple" | "hardcore";

export interface Word {
  id: WordId;
  en: string;
  target: string;
  romanized: string;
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

export type Status = "new" | "learning" | "mastered";

export interface WordState {
  id: WordId;
  status: Status;
  streak: number;
  seen: number;
}

export type Mode = "matching" | "mcq" | "reverse_type";

export type SessionKind = "normal" | "review";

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
}
