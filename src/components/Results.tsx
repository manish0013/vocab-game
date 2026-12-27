import type { SessionKind } from "../game/types";
import { StampAnimation } from "./StampAnimation";

interface Props {
  correct: number;
  total: number;
  chapterNumber: number;
  chapterMastered: number;
  chapterTotal: number;
  sessionKind: SessionKind;
  unlockedChapter?: number;
  reviewReady?: boolean;
  nextChapterNumber?: number;
  onPrimary: () => void;
  onHome: () => void;
}

export function Results({
  correct,
  total,
  chapterNumber,
  chapterMastered,
  chapterTotal,
  sessionKind,
  unlockedChapter,
  reviewReady,
  nextChapterNumber,
  onPrimary,
  onHome,
}: Props) {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const chapterPct =
    chapterTotal > 0 ? (chapterMastered / chapterTotal) * 100 : 0;

  const isReview = sessionKind === "review";
  const unlocked = typeof unlockedChapter === "number";
  const showStamp = isReview && unlocked;

  let primaryLabel: string;
  if (isReview && unlocked) {
    primaryLabel = `Open Chapter ${unlockedChapter} →`;
  } else if (isReview) {
    primaryLabel = "Back to home";
  } else if (reviewReady) {
    primaryLabel = nextChapterNumber
      ? `Start review → Ch ${nextChapterNumber}`
      : "Start review →";
  } else {
    primaryLabel = "Another round →";
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-8">
      <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
        {isReview ? "── Review complete ──" : "── Session complete ──"}
      </div>

      <div className="text-7xl font-bold text-ink mb-1 tabular-nums tracking-tight">
        {correct}
        <span className="text-ink-faint">/{total}</span>
      </div>
      <div className="text-ink-soft tracking-wider mb-6">{pct}% correct</div>

      {showStamp && unlockedChapter !== undefined && (
        <StampAnimation chapterNumber={unlockedChapter} />
      )}

      {reviewReady && !isReview && (
        <div className="mb-6 border-2 border-accent bg-accent-soft text-accent px-4 py-3 w-full max-w-sm text-center">
          <div className="text-[10px] font-bold tracking-[0.25em] uppercase mb-0.5">
            ★ Chapter {chapterNumber} complete
          </div>
          <div className="text-[11px] tracking-wider">
            Pass the review to unlock
            {nextChapterNumber ? ` Chapter ${nextChapterNumber}` : " the next chapter"}
          </div>
        </div>
      )}

      <div className="w-full max-w-sm mb-10">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-ink-soft mb-1.5 uppercase">
          <span>Chapter {chapterNumber}</span>
          <span className="tabular-nums">
            {chapterMastered} / {chapterTotal}
          </span>
        </div>
        <div className="h-3 w-full border-2 border-ink bg-paper overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-1000"
            style={{ width: `${chapterPct}%` }}
          />
        </div>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-3">
        <button
          onClick={onPrimary}
          className="w-full py-4 border-2 border-ink bg-accent text-paper font-bold tracking-[0.2em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
        >
          {primaryLabel}
        </button>
        <button
          onClick={onHome}
          className="w-full py-3 border-2 border-ink bg-paper text-ink font-bold tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
        >
          ← Languages
        </button>
      </div>
    </div>
  );
}
