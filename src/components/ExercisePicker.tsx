import type { ExerciseType } from "../game/types";

export interface ExerciseCardData {
  type: ExerciseType;
  name: string;
  available: boolean;
  currentChapter: number;
  totalChapters: number;
  chapterMastered: number;
  chapterTotal: number;
}

interface Props {
  languageName: string;
  nativeName: string;
  cards: ExerciseCardData[];
  onBack: () => void;
  onPick: (type: ExerciseType) => void;
}

export function ExercisePicker({
  languageName,
  nativeName,
  cards,
  onBack,
  onPick,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      <header className="px-5 pt-5 pb-5 border-b-2 border-ink bg-cream">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={onBack}
            className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
          >
            ← Languages
          </button>
          <span className="text-[10px] text-ink-soft tracking-[0.2em] uppercase invisible">
            Languages
          </span>
        </div>
        <div className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          Learning
        </div>
        <div className="flex items-baseline gap-3">
          <span
            className="text-4xl font-bold text-ink leading-none"
            dir="auto"
          >
            {nativeName}
          </span>
          <span className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase">
            {languageName}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-5 py-6 flex flex-col gap-4 bg-paper">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          ── Pick an exercise ──
        </div>
        {cards.map((c) => (
          <ExerciseCard key={c.type} card={c} onPick={onPick} />
        ))}
      </main>
    </div>
  );
}

function ExerciseCard({
  card,
  onPick,
}: {
  card: ExerciseCardData;
  onPick: (type: ExerciseType) => void;
}) {
  const pct =
    card.chapterTotal > 0
      ? (card.chapterMastered / card.chapterTotal) * 100
      : 0;
  const base = "block w-full border-2 p-5 text-left transition-all";
  const cls = card.available
    ? `${base} border-ink bg-paper shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none`
    : `${base} border-ink-faint bg-cream opacity-80 cursor-not-allowed`;

  return (
    <button
      onClick={() => card.available && onPick(card.type)}
      disabled={!card.available}
      className={cls}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="text-2xl font-bold text-ink leading-none mb-1.5">
            {card.name}
          </div>
          <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase">
            {card.available
              ? `Chapter ${card.currentChapter}${card.totalChapters > 0 ? ` of ${card.totalChapters}` : ""}`
              : "Not yet available"}
          </div>
        </div>
        {card.available ? (
          <span className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase whitespace-nowrap mt-1">
            Open →
          </span>
        ) : (
          <span className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase whitespace-nowrap border border-ink-faint px-2 py-1 mt-0.5">
            Coming soon
          </span>
        )}
      </div>
      {card.available && (
        <>
          <div className="flex items-center justify-between text-[10px] font-bold tracking-[0.2em] text-ink-soft mb-1.5 uppercase">
            <span>Mastered</span>
            <span className="tabular-nums">
              {card.chapterMastered} / {card.chapterTotal}
            </span>
          </div>
          <div className="h-2 w-full border-2 border-ink bg-paper overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </>
      )}
    </button>
  );
}
