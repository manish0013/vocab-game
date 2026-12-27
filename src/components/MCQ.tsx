import { useMemo, useState } from "react";
import type { Word } from "../game/types";
import { buildOptions } from "../game/session";
import { speak } from "../game/audio";

interface Props {
  target: Word;
  allWords: Word[];
  optionCount: number;
  speechLang: string;
  onComplete: (correct: boolean) => void;
}

type OptState = "idle" | "correct" | "wrong" | "muted";

function optionCls(state: OptState) {
  const base =
    "border-2 bg-paper p-4 text-center transition-all select-none min-h-[88px] flex flex-col items-center justify-center " +
    "shadow-[3px_3px_0_0_var(--color-ink)] " +
    "active:translate-x-[3px] active:translate-y-[3px] active:shadow-none";
  switch (state) {
    case "idle":
      return `${base} border-ink text-ink`;
    case "correct":
      return `${base} border-correct bg-correct-soft text-correct shadow-[3px_3px_0_0_var(--color-correct)]`;
    case "wrong":
      return `${base} border-wrong bg-wrong-soft text-wrong shadow-[3px_3px_0_0_var(--color-wrong)]`;
    case "muted":
      return `${base} border-ink-faint text-ink-faint opacity-50 shadow-none`;
  }
}

export function MCQ({
  target,
  allWords,
  optionCount,
  speechLang,
  onComplete,
}: Props) {
  const options = useMemo(
    () => buildOptions(target, allWords, optionCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [target.id, optionCount],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const answered = picked !== null;
  const isCorrect = picked === target.id;

  function handlePick(w: Word) {
    if (answered) return;
    setPicked(w.id);
    speak(target.target, speechLang, target.romanized);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-8">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
          Translate
        </div>
        <div className="text-5xl sm:text-6xl font-bold text-ink leading-tight">
          {target.en}
        </div>
        {answered && (
          <div className="mt-6 text-sm text-ink-soft tracking-wide">
            <span className="font-bold text-ink">{target.target}</span>
            <span className="mx-2 text-ink-faint">·</span>
            <span>{target.romanized}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 px-5 pb-5">
        {options.map((opt) => {
          const state: OptState = !answered
            ? "idle"
            : opt.id === target.id
              ? "correct"
              : opt.id === picked
                ? "wrong"
                : "muted";
          return (
            <button
              key={opt.id}
              onClick={() => handlePick(opt)}
              disabled={answered}
              className={optionCls(state)}
            >
              <div className="text-2xl sm:text-3xl font-bold leading-tight">
                {opt.target}
              </div>
              <div className="text-[11px] text-ink-soft mt-1 tracking-wide">
                {opt.romanized}
              </div>
            </button>
          );
        })}
      </div>

      <div className="px-5 pb-6">
        <button
          onClick={() => onComplete(isCorrect)}
          disabled={!answered}
          className={`w-full py-4 border-2 text-base font-bold tracking-[0.15em] uppercase transition-all
            ${
              answered
                ? isCorrect
                  ? "bg-correct text-paper border-ink shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                  : "bg-wrong text-paper border-ink shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                : "bg-cream text-ink-faint border-ink-faint shadow-none cursor-not-allowed"
            }`}
        >
          {answered
            ? isCorrect
              ? "Correct → next"
              : "Continue"
            : "Pick an answer"}
        </button>
      </div>
    </div>
  );
}
