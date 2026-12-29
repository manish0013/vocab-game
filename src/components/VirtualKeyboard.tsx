interface Props {
  layout: string[][];
  onKey: (ch: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  dir: "ltr" | "rtl";
}

/**
 * Minimal on-screen keyboard: tap a key to insert, backspace to delete, enter
 * to submit. Letters-only for Stage 1; diacritics row will land when Hardcore
 * strictness ships in Stage 2.
 */
export function VirtualKeyboard({
  layout,
  onKey,
  onBackspace,
  onSubmit,
  dir,
}: Props) {
  return (
    <div className="border-t-2 border-ink bg-cream px-2 py-2" dir={dir}>
      <div className="flex flex-col gap-1.5">
        {layout.map((row, ri) => (
          <div key={ri} className="flex justify-center gap-1">
            {row.map((ch, ci) => (
              <button
                key={`${ri}-${ci}`}
                onClick={() => onKey(ch)}
                className="min-w-[8%] px-1 py-2 border-2 border-ink bg-paper text-ink text-base font-bold active:bg-accent-soft active:translate-y-[1px] transition-all"
              >
                {ch}
              </button>
            ))}
          </div>
        ))}
        <div className="flex justify-center gap-1 mt-1">
          <button
            onClick={onBackspace}
            className="px-4 py-2 border-2 border-ink bg-paper text-ink text-xs font-bold tracking-widest uppercase active:bg-wrong-soft transition-all"
          >
            ⌫
          </button>
          <button
            onClick={() => onKey(" ")}
            className="flex-1 max-w-[40%] px-4 py-2 border-2 border-ink bg-paper text-ink text-xs font-bold tracking-widest uppercase active:bg-accent-soft transition-all"
          >
            space
          </button>
          <button
            onClick={onSubmit}
            className="px-4 py-2 border-2 border-ink bg-accent text-paper text-xs font-bold tracking-widest uppercase active:bg-correct active:translate-y-[1px] transition-all"
          >
            ↵
          </button>
        </div>
      </div>
    </div>
  );
}

// Standard Arabic keyboard layout (letters only).
export const ARABIC_LAYOUT: string[][] = [
  ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج"],
  ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط"],
  ["ئ", "ء", "ؤ", "ر", "ى", "ة", "و", "ز", "ظ", "د", "ذ"],
  ["أ", "إ", "آ"],
];

// Hindi Devanagari keyboard — organised alphabetically (varga order) with a
// row of matras (vowel signs) + anusvara/chandrabindu for common endings.
export const HINDI_LAYOUT: string[][] = [
  ["क", "ख", "ग", "घ", "च", "छ", "ज", "झ", "ट", "ठ", "ड"],
  ["ढ", "त", "थ", "द", "ध", "न", "प", "फ", "ब", "भ", "म"],
  ["य", "र", "ल", "व", "श", "ष", "स", "ह", "ज़", "ड़", "ढ़"],
  ["अ", "आ", "इ", "ई", "उ", "ऊ", "ए", "ऐ", "ओ", "औ"],
  ["ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ", "ं", "ँ", "ः"],
  ["़", "्"],
];
