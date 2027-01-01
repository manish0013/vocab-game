import { useRef, useState } from "react";
import type { Word } from "../game/types";
import { matchesEnglish } from "../game/match";
import { speak } from "../game/audio";

interface Props {
  target: Word;
  speechLang: string;
  onComplete: (correct: boolean) => void;
}

export function ReverseType({ target, speechLang, onComplete }: Props) {
  const [input, setInput] = useState("");
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  function submit() {
    if (answered) return;
    if (input.trim().length === 0) return;
    const ok = matchesEnglish(input, target.en, {
      aliases: target.accepted_aliases,
    });
    setIsCorrect(ok);
    setAnswered(true);
    speak(target.target, speechLang, target.romanized);
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") submit();
  }

  function speakTarget() {
    speak(target.target, speechLang, target.romanized);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-6">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
          Type the English
        </div>
        <button
          onClick={speakTarget}
          className="text-4xl sm:text-5xl font-bold text-ink leading-tight mb-2"
          aria-label="Play audio"
        >
          {target.target}
        </button>
        <div className="text-[11px] text-ink-soft tracking-wider">
          tap to hear
        </div>

        {answered && (
          <div
            className={`mt-6 text-sm tracking-wide ${
              isCorrect ? "text-correct" : "text-wrong"
            }`}
          >
            {isCorrect ? "✓ correct" : `answer: ${target.en}`}
          </div>
        )}
      </div>

      <div className="px-5 pb-4">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={answered}
          placeholder="type English…"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={`w-full border-2 bg-paper p-4 text-center text-xl font-bold tracking-wide transition-all shadow-[3px_3px_0_0_var(--color-ink)]
            ${
              answered
                ? isCorrect
                  ? "border-correct text-correct"
                  : "border-wrong text-wrong"
                : "border-ink text-ink focus:outline-none focus:border-accent focus:shadow-[3px_3px_0_0_var(--color-accent)]"
            }`}
        />
      </div>

      <div className="px-5 pb-6">
        <button
          onClick={answered ? () => onComplete(isCorrect) : submit}
          disabled={!answered && input.trim().length === 0}
          className={`w-full py-4 border-2 text-base font-bold tracking-[0.15em] uppercase transition-all
            ${
              answered
                ? isCorrect
                  ? "bg-correct text-paper border-ink shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                  : "bg-wrong text-paper border-ink shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
                : input.trim().length === 0
                  ? "bg-cream text-ink-faint border-ink-faint shadow-none cursor-not-allowed"
                  : "bg-ink text-paper border-ink shadow-[3px_3px_0_0_var(--color-accent)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none"
            }`}
        >
          {answered
            ? isCorrect
              ? "Correct → next"
              : "Continue"
            : "Check"}
        </button>
      </div>
    </div>
  );
}
