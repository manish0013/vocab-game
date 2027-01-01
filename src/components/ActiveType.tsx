import { useState } from "react";
import type { DifficultyMode, Word } from "../game/types";
import { matchesArabic } from "../game/match-ar";
import { matchesHindi } from "../game/match-hi";
import { speak } from "../game/audio";
import {
  VirtualKeyboard,
  ARABIC_LAYOUT,
  HINDI_LAYOUT,
} from "./VirtualKeyboard";

interface Props {
  target: Word;
  speechLang: string;
  langCode: string;
  direction: "ltr" | "rtl";
  mode: DifficultyMode;
  onComplete: (correct: boolean) => void;
}

export function ActiveType({
  target,
  speechLang,
  langCode,
  direction,
  mode,
  onComplete,
}: Props) {
  const [input, setInput] = useState("");
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const matcher = langCode === "ar" ? matchesArabic : matchesHindi;
  const layout = langCode === "ar" ? ARABIC_LAYOUT : HINDI_LAYOUT;

  function submit() {
    if (answered) return;
    if (input.trim().length === 0) return;
    const ok = matcher(input, target.target, mode, target.accepted_aliases);
    setIsCorrect(ok);
    setAnswered(true);
    speak(target.target, speechLang, target.romanized);
  }

  function appendKey(ch: string) {
    if (answered) return;
    setInput((p) => p + ch);
  }

  function backspace() {
    if (answered) return;
    setInput((p) => p.slice(0, -1));
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-4">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
          Translate · type it
        </div>
        <div className="text-4xl sm:text-5xl font-bold text-ink leading-tight mb-6">
          {target.en}
        </div>

        <div
          className={`w-full border-2 bg-paper p-4 text-center text-2xl sm:text-3xl font-bold tracking-wide transition-all min-h-[64px] shadow-[3px_3px_0_0_var(--color-ink)]
            ${
              answered
                ? isCorrect
                  ? "border-correct text-correct"
                  : "border-wrong text-wrong"
                : "border-ink text-ink"
            }`}
          dir={direction}
        >
          {input || (
            <span className="text-ink-faint text-sm font-normal tracking-wider">
              {direction === "rtl" ? "اكتب الجواب" : "टाइप करें"}
            </span>
          )}
        </div>

        {answered && (
          <div className="mt-4 text-sm tracking-wide">
            {isCorrect ? (
              <span className="text-correct font-bold">✓ correct</span>
            ) : (
              <>
                <span className="text-wrong font-bold">answer: </span>
                <span className="font-bold text-ink" dir={direction}>
                  {target.target}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {!answered && (
        <VirtualKeyboard
          layout={layout}
          onKey={appendKey}
          onBackspace={backspace}
          onSubmit={submit}
          dir={direction}
        />
      )}

      {answered && (
        <div className="px-5 pb-6">
          <button
            onClick={() => onComplete(isCorrect)}
            className={`w-full py-4 border-2 border-ink font-bold tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all text-paper
              ${isCorrect ? "bg-correct" : "bg-wrong"}`}
          >
            {isCorrect ? "Correct → next" : "Continue"}
          </button>
        </div>
      )}
    </div>
  );
}
