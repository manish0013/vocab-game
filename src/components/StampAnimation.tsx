interface Props {
  chapterNumber: number;
}

/**
 * Rubber stamp impact: lands on the paper with a quick scale-down + tiny
 * overshoot, then settles rotated at -5°. Plays once on mount (via CSS
 * keyframes) and stays visible after.
 */
export function StampAnimation({ chapterNumber }: Props) {
  return (
    <div className="my-6 flex justify-center">
      <div className="stamp-impact border-[3px] border-accent px-6 py-3 relative">
        <div className="absolute inset-[3px] border border-accent pointer-events-none" />
        <div className="text-[10px] font-bold tracking-[0.35em] text-accent uppercase leading-none mb-1 text-center">
          Chapter N° {String(chapterNumber).padStart(2, "0")}
        </div>
        <div className="text-2xl font-bold tracking-[0.25em] text-accent uppercase leading-tight text-center">
          Unlocked
        </div>
      </div>
    </div>
  );
}
