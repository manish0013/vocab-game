import { useMemo, useState } from "react";
import type { Chapter, WordStates } from "../game/types";
import {
  chapterMasteredCount,
  isChapterComplete,
} from "../game/state";
import { speak } from "../game/audio";

interface Props {
  languageName: string;
  chapters: Chapter[];
  wordStates: WordStates;
  currentChapterNumber: number;
  speechLang: string;
  onBack: () => void;
}

type Status = "complete" | "in-progress" | "locked";

function statusFor(
  chapter: Chapter,
  wordStates: WordStates,
  currentChapterNumber: number,
): Status {
  if (isChapterComplete(chapter, wordStates)) return "complete";
  if (chapter.number <= currentChapterNumber) return "in-progress";
  return "locked";
}

// Deterministic small tilt per chapter — makes the grid feel hand-stamped
// instead of mechanically aligned.
function tiltFor(n: number): number {
  const seed = (n * 17) % 7;
  return seed - 3; // -3 .. +3 degrees
}

export function StampBook({
  languageName,
  chapters,
  wordStates,
  currentChapterNumber,
  speechLang,
  onBack,
}: Props) {
  const [selected, setSelected] = useState<Chapter | null>(null);

  const completedCount = useMemo(
    () =>
      chapters.filter((c) => isChapterComplete(c, wordStates)).length,
    [chapters, wordStates],
  );

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 pt-5 pb-5 border-b-2 border-ink bg-cream">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={onBack}
            className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
          >
            ← Back
          </button>
          <span className="text-[10px] tracking-[0.2em] invisible">Back</span>
        </div>
        <div className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          Stamp book · {languageName}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-bold text-ink tabular-nums tracking-tight">
            {completedCount}
          </span>
          <span className="text-ink-faint text-xl tabular-nums">
            / {chapters.length}
          </span>
          <span className="text-[11px] font-bold text-ink-soft tracking-[0.2em] uppercase ml-1">
            chapters stamped
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-paper px-5 py-6">
        <div className="grid grid-cols-4 gap-3">
          {chapters.map((ch) => {
            const status = statusFor(ch, wordStates, currentChapterNumber);
            return (
              <StampCell
                key={ch.id}
                chapter={ch}
                status={status}
                selected={selected?.id === ch.id}
                onTap={() => {
                  if (status === "locked") return;
                  setSelected((s) => (s?.id === ch.id ? null : ch));
                }}
              />
            );
          })}
        </div>

        {selected && (
          <ChapterWordList
            key={selected.id}
            chapter={selected}
            wordStates={wordStates}
            speechLang={speechLang}
          />
        )}
      </main>
    </div>
  );
}

function StampCell({
  chapter,
  status,
  selected,
  onTap,
}: {
  chapter: Chapter;
  status: Status;
  selected: boolean;
  onTap: () => void;
}) {
  const tilt = status === "complete" ? tiltFor(chapter.number) : 0;
  const base =
    "aspect-[3/2] border-2 flex flex-col items-center justify-center transition-all select-none";
  let cls = base;
  if (status === "complete") {
    cls += ` border-accent bg-paper text-accent shadow-[2px_2px_0_0_var(--color-ink)] ${selected ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : ""}`;
  } else if (status === "in-progress") {
    cls += " border-dashed border-ink text-ink bg-paper";
  } else {
    cls += " border-dashed border-ink-faint text-ink-faint bg-cream cursor-not-allowed";
  }
  return (
    <button
      onClick={onTap}
      disabled={status === "locked"}
      className={cls}
      style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}
      aria-label={`Chapter ${chapter.number} · ${status}`}
    >
      {status === "locked" ? (
        <div className="text-xl font-bold text-ink-faint">·</div>
      ) : (
        <>
          <div className="text-[8px] font-bold tracking-[0.2em] uppercase leading-none mb-0.5">
            N°
          </div>
          <div className="text-xl font-bold tabular-nums leading-none">
            {String(chapter.number).padStart(2, "0")}
          </div>
          {status === "complete" ? (
            <div className="text-[7px] font-bold tracking-[0.25em] mt-0.5 uppercase">
              ✓ done
            </div>
          ) : (
            <div className="text-[7px] font-bold tracking-[0.2em] mt-0.5 uppercase opacity-70">
              active
            </div>
          )}
        </>
      )}
    </button>
  );
}

function ChapterWordList({
  chapter,
  wordStates,
  speechLang,
}: {
  chapter: Chapter;
  wordStates: WordStates;
  speechLang: string;
}) {
  const masteredCount = chapterMasteredCount(chapter, wordStates);
  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between mb-3">
        <div className="text-[10px] font-bold tracking-[0.25em] text-ink-soft uppercase">
          Chapter {chapter.number}
        </div>
        <div className="text-[10px] font-bold tabular-nums text-ink-soft tracking-wider">
          {masteredCount} / {chapter.words.length} mastered
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {chapter.words.map((w) => {
          const st = wordStates[w.id];
          const mastered = st?.status === "mastered";
          const learning = st?.status === "learning";
          return (
            <button
              key={w.id}
              onClick={() => speak(w.target, speechLang, w.romanized)}
              className={`flex items-center justify-between border-2 p-2.5 px-3 text-left transition-all
                ${
                  mastered
                    ? "border-ink bg-paper"
                    : learning
                      ? "border-ink-faint bg-paper opacity-80"
                      : "border-ink-faint bg-cream opacity-50"
                }`}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-ink truncate">
                  {w.en}
                </div>
              </div>
              <div
                className="text-base font-bold text-accent ml-3 shrink-0"
                dir="auto"
              >
                {w.target}
              </div>
              {mastered && (
                <div className="text-[9px] font-bold text-correct ml-2 tracking-[0.15em] uppercase">
                  ✓
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
