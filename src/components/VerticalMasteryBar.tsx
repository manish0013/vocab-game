interface Props {
  mastered: number;
  total: number;
}

/**
 * Thin vertical "thermometer" showing chapter mastery. Fills from the bottom
 * up. Always visible along the left edge of home / session / results screens.
 */
export function VerticalMasteryBar({ mastered, total }: Props) {
  const pct = total > 0 ? (mastered / total) * 100 : 0;
  return (
    <div className="flex flex-col w-6 border-r-2 border-ink bg-cream shrink-0">
      <div className="flex-1 flex flex-col-reverse p-0.5 min-h-0">
        <div
          className="w-full bg-accent transition-[height] duration-700 ease-out"
          style={{ height: `${pct}%` }}
        />
      </div>
      <div className="text-[9px] font-bold tabular-nums text-ink-soft text-center py-1 border-t border-ink-soft tracking-tight">
        {mastered}
        <br />
        <span className="text-ink-faint">/{total}</span>
      </div>
    </div>
  );
}
