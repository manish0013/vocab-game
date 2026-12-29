import { useMemo, useState } from "react";
import type { DifficultyMode, Session, Word, WordId } from "../game/types";
import { MCQ } from "./MCQ";
import { Matching } from "./Matching";
import { ReverseType } from "./ReverseType";
import { ActiveType } from "./ActiveType";

interface Props {
  session: Session;
  words: Word[];
  speechLang: string;
  langCode: string;
  direction: "ltr" | "rtl";
  mode: DifficultyMode;
  onSlotAnswered: (correctIds: WordId[], wrongIds: WordId[]) => void;
  onSessionComplete: () => void;
}

export function SessionRunner({
  session,
  words,
  speechLang,
  langCode,
  direction,
  mode,
  onSlotAnswered,
  onSessionComplete,
}: Props) {
  const [index, setIndex] = useState(0);
  const wordsById = useMemo(() => {
    const m = new Map<string, Word>();
    for (const w of words) m.set(w.id, w);
    return m;
  }, [words]);

  const slot = session.slots[index];

  function advance() {
    const nextIndex = index + 1;
    if (nextIndex >= session.slots.length) {
      onSessionComplete();
    } else {
      setIndex(nextIndex);
    }
  }

  function handleMcqComplete(correct: boolean) {
    const id = slot.wordIds[0];
    onSlotAnswered(correct ? [id] : [], correct ? [] : [id]);
    advance();
  }

  function handleMatchingComplete(correctIds: WordId[]) {
    const wrongIds = slot.wordIds.filter((id) => !correctIds.includes(id));
    onSlotAnswered(correctIds, wrongIds);
    advance();
  }

  if (!slot) return null;

  if (slot.mode === "matching") {
    const slotWords = slot.wordIds
      .map((id) => wordsById.get(id))
      .filter((w): w is Word => !!w);
    return (
      <Matching
        key={`slot-${index}`}
        words={slotWords}
        speechLang={speechLang}
        onComplete={handleMatchingComplete}
      />
    );
  }

  const target = wordsById.get(slot.wordIds[0]);
  if (!target) return null;

  if (slot.mode === "reverse_type") {
    // In Simple mode, reverse-type is the original "see target, type English".
    // In Hardcore, it flips to "see English, type target" via ActiveType.
    if (mode === "hardcore") {
      return (
        <ActiveType
          key={`slot-${index}`}
          target={target}
          speechLang={speechLang}
          langCode={langCode}
          direction={direction}
          onComplete={handleMcqComplete}
        />
      );
    }
    return (
      <ReverseType
        key={`slot-${index}`}
        target={target}
        speechLang={speechLang}
        onComplete={handleMcqComplete}
      />
    );
  }

  return (
    <MCQ
      key={`slot-${index}`}
      target={target}
      allWords={words}
      optionCount={4}
      speechLang={speechLang}
      onComplete={handleMcqComplete}
    />
  );
}
