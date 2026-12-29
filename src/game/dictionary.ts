import words from "../data/english-dict.json";

// 141k common lowercase English words from the system dictionary, plus every
// single-word gloss from our vocabulary deck so our own answers are always
// recognized. Used to reject "typos" that happen to form a different real
// English word (e.g. "monkey" when the expected answer is "donkey").
const DICT = new Set<string>(words as string[]);

export function isRealEnglishWord(word: string): boolean {
  return DICT.has(word.toLowerCase());
}

export function dictionarySize(): number {
  return DICT.size;
}
