interface Props {
  mastered: number;
  total: number;
}

export function MasteryBar({ mastered, total }: Props) {
  const pct = total > 0 ? (mastered / total) * 100 : 0;
  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-ink-soft mb-1.5 uppercase">
        <span>Mastered</span>
        <span className="tabular-nums">
          {mastered} / {total}
        </span>
      </div>
      <div className="h-3 w-full border-2 border-ink bg-paper overflow-hidden">
        <div
          className="h-full bg-accent transition-all duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
