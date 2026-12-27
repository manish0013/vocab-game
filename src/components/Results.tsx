interface Props {
  correct: number;
  total: number;
  mastered: number;
  totalWords: number;
  onNextSession: () => void;
  onHome: () => void;
}

export function Results({
  correct,
  total,
  mastered,
  totalWords,
  onNextSession,
  onHome,
}: Props) {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const masteryPct = totalWords > 0 ? (mastered / totalWords) * 100 : 0;
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10">
      <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
        ── Session complete ──
      </div>
      <div className="text-7xl font-bold text-ink mb-1 tabular-nums tracking-tight">
        {correct}
        <span className="text-ink-faint">/{total}</span>
      </div>
      <div className="text-ink-soft tracking-wider mb-10">{pct}% correct</div>

      <div className="w-full max-w-sm mb-10">
        <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-ink-soft mb-1.5 uppercase">
          <span>Mastered</span>
          <span className="tabular-nums">
            {mastered} / {totalWords}
          </span>
        </div>
        <div className="h-3 w-full border-2 border-ink bg-paper overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-1000"
            style={{ width: `${masteryPct}%` }}
          />
        </div>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-3">
        <button
          onClick={onNextSession}
          className="w-full py-4 border-2 border-ink bg-accent text-paper font-bold tracking-[0.2em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
        >
          Another round →
        </button>
        <button
          onClick={onHome}
          className="w-full py-3 border-2 border-ink bg-paper text-ink font-bold tracking-[0.15em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
        >
          ← Home
        </button>
      </div>
    </div>
  );
}
