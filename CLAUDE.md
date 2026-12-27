# vocab_game

Lightweight browser-based vocabulary game. English is the base language, learner is trying to learn a target language. First target: Hindi (en → hi). Later: Arabic, French, etc.

## Scope of v1 (prototype)

- Three languages exposed in the picker: **Hindi** (50 words), **Arabic** (50 words, sourced from Routledge *Frequency Dictionary of Contemporary Arabic Fiction* — top content words, skipping grammar particles), **French** (stub). Hindi and Arabic are `available: true`; French renders as "Coming soon".
- No backend, no accounts. Progress in `localStorage`, keyed per language (`vocab_game_states_v1_<code>`).
- Single URL. Mobile-first responsive. No install, no PWA.

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (via `@tailwindcss/vite` plugin, `@import "tailwindcss"` in CSS)
- No UI library (shadcn deferred) — hand-rolled Tailwind components
- `speechSynthesis` for Hindi pronunciation on answer reveal

## Game modes (difficulty ladder)

1. **Matching** — 4 English cards ↔ 4 Hindi cards, tap to pair (recognition)
2. **MCQ** — show English word, pick Hindi from 4 options (cued recall)
3. **Hard MCQ** — same mechanic as MCQ but with 8 options (wider cue space)

Typing / fill-in-the-blank deferred to v2 (needs per-script on-screen keyboard — tap-the-tiles breaks on Arabic positional letter forms).

## Word state machine

Each word has a status + streak counter, persisted in `localStorage`:

- `new` → unseen
- `learning` → seen at least once
- `mastered` → **2 correct answers in a row** (tuned down from 3 for faster progression)

Transitions:
- Correct answer: streak++, if streak >= 2 → `mastered`, else if `new` → `learning`
- Wrong answer: streak = 0, if `mastered` → back to `learning`, if `new` → `learning`

## Session composition (10 words / 7 slots)

- **1 matching slot** = 4 words (prefer `new`, backfill with `learning`)
- **5 MCQ slots** = 5 `learning` words, prioritized by streak (streak=1 picked before streak=0 so near-mastered words graduate fast)
- **1 hard MCQ slot** = 1 `mastered` word reviewed with 8 options (backfill with any `learning` or unused if no mastered exists yet)

Mastery bar at top shows `mastered_count / total_words`. No session bar.

## Project layout

```
vocab_game/
├── CLAUDE.md          # this file
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── data/
    │   ├── hindi.json        # filled pack (50 words)
    │   ├── arabic.json       # stub pack, available: false
    │   ├── french.json       # stub pack, available: false
    │   └── languages.ts      # registry: imports all packs
    ├── game/
    │   ├── types.ts     # Word, LanguagePack, WordState, Session
    │   ├── state.ts     # per-language localStorage + transitions
    │   ├── session.ts   # session composer
    │   └── audio.ts     # speak(text, speechLang, romanized?)
    └── components/
        ├── LanguagePicker.tsx  # root screen: list of language cards
        ├── Matching.tsx
        ├── MCQ.tsx
        ├── MasteryBar.tsx
        ├── Results.tsx
        └── SessionRunner.tsx
```

## Data model

Each language is a pack:

```ts
{
  code: "hi",            // short code — localStorage key suffix
  name: "Hindi",         // English display name
  native_name: "हिन्दी",  // display in own script
  speech_lang: "hi-IN",  // BCP-47 tag for speechSynthesis
  direction: "ltr",      // optional, "rtl" for Arabic
  available: boolean,    // false = "Coming soon" tile
  words: Word[]
}
```

Words use language-neutral field names:

```ts
{ id: "w001", en: "one", target: "एक", romanized: "ek" }
```

## Screens / navigation

```
picker (root) ──pick lang──▶ home ──start──▶ session ──done──▶ results
   ▲                           │                                 │
   └──── ← Home (header) ──────┴─────────────────────────────────┘
                                                                 │
                                       ──────Another round───────┘
```

- Header on home/session/results: `← Home` (returns to picker), language name centered, `Reset` (home only), mastery bar below.
- Picker header shows total mastered across all `available: true` languages.

## Commands

```bash
npm install
npm run dev     # http://localhost:5173
npm run build
```

## Deferred for v2+

- Fill-in-the-blank mode (needs example sentences in word data)
- Typing mode (needs per-script on-screen keyboard — Devanagari, Arabic)
- Additional language pairs (Arabic, French, …) — data structure already language-agnostic
- Accounts / cloud sync
- Proper SM-2 / Anki-style spaced repetition
- Audio for the English prompt (currently only Hindi reveal is spoken)
- Grammar modules (conjugation, sentence building)
