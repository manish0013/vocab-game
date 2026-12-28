import type { LangCode } from "../game/types";

export interface LanguageCardData {
  code: LangCode;
  name: string;
  native_name: string;
  available: boolean;
  currentChapter: number;
  totalChapters: number;
  chapterMastered: number;
  chapterTotal: number;
}

interface Props {
  cards: LanguageCardData[];
  totalMastered: number;
  totalWords: number;
  onPick: (code: LangCode) => void;
  onOpenBackup: () => void;
}

export function LanguagePicker({
  cards,
  totalMastered,
  totalWords,
  onPick,
  onOpenBackup,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      <header className="px-5 pt-6 pb-5 border-b-2 border-ink bg-cream">
        <div className="flex items-baseline justify-between mb-5">
          <span className="text-sm font-bold tracking-[0.3em] text-ink uppercase">
            Vocab
          </span>
          <span className="text-[10px] text-ink-soft tracking-[0.2em] uppercase">
            v0.2
          </span>
        </div>
        <div className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          Total mastered
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-bold text-ink tabular-nums tracking-tight">
            {totalMastered}
          </span>
          <span className="text-ink-faint text-xl tabular-nums">
            / {totalWords}
          </span>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-5 py-6 flex flex-col gap-4 bg-paper">
        <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
          ── Pick a language ──
        </div>
        {cards.map((c) => (
          <LanguageCard key={c.code} card={c} onPick={onPick} />
        ))}
        <button
          onClick={onOpenBackup}
          className="mt-4 text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent self-center"
        >
          📁 Backup &amp; restore
        </button>
      </main>
    </div>
  );
}

function LanguageCard({
  card,
  onPick,
}: {
  card: LanguageCardData;
  onPick: (code: LangCode) => void;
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
      onClick={() => card.available && onPick(card.code)}
      disabled={!card.available}
      className={cls}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div
            className="text-3xl font-bold text-ink leading-none mb-1.5"
            dir="auto"
          >
            {card.native_name}
          </div>
          <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase">
            English → {card.name}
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
            <span>
              Chapter {card.currentChapter}
              {card.totalChapters > 0 ? ` of ${card.totalChapters}` : ""}
            </span>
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
