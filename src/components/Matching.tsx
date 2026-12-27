import { Fragment, useMemo, useState } from "react";
import type { Word, WordId } from "../game/types";
import { shuffleWords } from "../game/session";
import { speak } from "../game/audio";

interface Props {
  words: Word[];
  speechLang: string;
  onComplete: (correctIds: WordId[]) => void;
}

type CardState = "idle" | "picked" | "matched" | "wrong";

function cardCls(state: CardState) {
  const base =
    "border-2 px-3 py-4 text-center transition-all select-none flex flex-col items-center justify-center min-h-[80px] " +
    "shadow-[3px_3px_0_0_var(--color-ink)] " +
    "active:translate-x-[3px] active:translate-y-[3px] active:shadow-none";
  switch (state) {
    case "idle":
      return `${base} bg-paper border-ink text-ink`;
    case "picked":
      return `${base} bg-accent-soft border-accent text-accent shadow-[3px_3px_0_0_var(--color-accent)]`;
    case "matched":
      return `${base} bg-correct-soft border-correct text-correct opacity-70 shadow-none`;
    case "wrong":
      return `${base} bg-wrong-soft border-wrong text-wrong shadow-[3px_3px_0_0_var(--color-wrong)]`;
  }
}

export function Matching({ words, speechLang, onComplete }: Props) {
  const enCards = useMemo(() => shuffleWords(words), [words]);
  const hiCards = useMemo(() => shuffleWords(words), [words]);

  const [pickedEn, setPickedEn] = useState<WordId | null>(null);
  const [pickedHi, setPickedHi] = useState<WordId | null>(null);
  const [matched, setMatched] = useState<Set<WordId>>(new Set());
  const [wrongEver, setWrongEver] = useState<Set<WordId>>(new Set());
  const [flash, setFlash] = useState<{ en: WordId; hi: WordId } | null>(null);

  function tryMatch(enId: WordId, hiId: WordId) {
    if (enId === hiId) {
      const next = new Set(matched);
      next.add(enId);
      setMatched(next);
      const word = words.find((w) => w.id === enId);
      if (word) speak(word.target, speechLang, word.romanized);
      setPickedEn(null);
      setPickedHi(null);
      if (next.size === words.length) {
        const correctIds = words
          .map((w) => w.id)
          .filter((id) => !wrongEver.has(id));
        setTimeout(() => onComplete(correctIds), 500);
      }
    } else {
      setFlash({ en: enId, hi: hiId });
      const nw = new Set(wrongEver);
      nw.add(enId);
      nw.add(hiId);
      setWrongEver(nw);
      setTimeout(() => {
        setFlash(null);
        setPickedEn(null);
        setPickedHi(null);
      }, 650);
    }
  }

  function handleEn(id: WordId) {
    if (matched.has(id) || flash) return;
    if (pickedHi) {
      tryMatch(id, pickedHi);
    } else {
      setPickedEn(id);
    }
  }

  function handleHi(id: WordId) {
    if (matched.has(id) || flash) return;
    if (pickedEn) {
      tryMatch(pickedEn, id);
    } else {
      setPickedHi(id);
    }
  }

  function stateFor(id: WordId, side: "en" | "hi"): CardState {
    if (matched.has(id)) return "matched";
    if (flash && flash[side] === id) return "wrong";
    if (side === "en" && pickedEn === id) return "picked";
    if (side === "hi" && pickedHi === id) return "picked";
    return "idle";
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-4 pb-3 text-center">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase">
          Match the pairs
        </div>
        <div className="text-xs text-ink-soft mt-1 tabular-nums tracking-wider">
          {matched.size} / {words.length}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-2 gap-4 px-5 py-4 auto-rows-fr items-stretch">
        {Array.from({ length: words.length }).map((_, i) => {
          const en = enCards[i];
          const hi = hiCards[i];
          return (
            <Fragment key={i}>
              <button
                onClick={() => handleEn(en.id)}
                disabled={matched.has(en.id)}
                className={cardCls(stateFor(en.id, "en"))}
              >
                <span className="text-lg font-bold">{en.en}</span>
              </button>
              <button
                onClick={() => handleHi(hi.id)}
                disabled={matched.has(hi.id)}
                className={cardCls(stateFor(hi.id, "hi"))}
              >
                <span className="text-xl font-bold leading-tight">
                  {hi.target}
                </span>
                <span className="text-[11px] text-ink-soft mt-1 tracking-wide">
                  {hi.romanized}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
