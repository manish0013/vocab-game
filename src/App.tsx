import { useEffect, useMemo, useState } from "react";
import type {
  LangCode,
  LanguagePack,
  Session,
  WordId,
  WordStates,
} from "./game/types";
import { LANGUAGES, getLanguage } from "./data/languages";
import {
  loadStates,
  saveStates,
  applyAnswer,
  masteryCount,
  resetStates,
} from "./game/state";
import { composeSession } from "./game/session";
import { primeVoices } from "./game/audio";
import { MasteryBar } from "./components/MasteryBar";
import { SessionRunner } from "./components/SessionRunner";
import { Results } from "./components/Results";
import { LanguagePicker } from "./components/LanguagePicker";

type StatesByLang = Record<LangCode, WordStates>;

type Screen =
  | { kind: "picker" }
  | { kind: "home"; code: LangCode }
  | {
      kind: "session";
      code: LangCode;
      session: Session;
      correct: number;
      total: number;
    }
  | { kind: "results"; code: LangCode; correct: number; total: number };

function initialStates(): StatesByLang {
  const out: StatesByLang = {};
  for (const pack of LANGUAGES) {
    if (pack.available) {
      out[pack.code] = loadStates(pack.words, pack.code);
    }
  }
  return out;
}

export default function App() {
  const [statesByLang, setStatesByLang] = useState<StatesByLang>(initialStates);
  const [screen, setScreen] = useState<Screen>({ kind: "picker" });

  useEffect(() => {
    primeVoices();
  }, []);

  useEffect(() => {
    for (const code in statesByLang) {
      saveStates(statesByLang[code], code);
    }
  }, [statesByLang]);

  const activePack: LanguagePack | null =
    screen.kind !== "picker" ? (getLanguage(screen.code) ?? null) : null;
  const activeStates = activePack ? statesByLang[activePack.code] : null;
  const activeMastered = activeStates ? masteryCount(activeStates) : 0;

  const pickerStats = useMemo(() => {
    let totalMastered = 0;
    let totalWords = 0;
    const cards = LANGUAGES.map((pack) => {
      const states = statesByLang[pack.code];
      const m = states ? masteryCount(states) : 0;
      if (pack.available) {
        totalMastered += m;
        totalWords += pack.words.length;
      }
      return {
        code: pack.code,
        name: pack.name,
        native_name: pack.native_name,
        available: pack.available,
        mastered: m,
        total: pack.words.length,
      };
    });
    return { cards, totalMastered, totalWords };
  }, [statesByLang]);

  function selectLang(code: LangCode) {
    setScreen({ kind: "home", code });
  }

  function goPicker() {
    setScreen({ kind: "picker" });
  }

  function startSession() {
    if (!activePack || !activeStates) return;
    const session = composeSession(activePack.words, activeStates);
    setScreen({
      kind: "session",
      code: activePack.code,
      session,
      correct: 0,
      total: 0,
    });
  }

  function handleSlotAnswered(correctIds: WordId[], wrongIds: WordId[]) {
    if (!activePack) return;
    const code = activePack.code;
    setStatesByLang((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      const newStates: WordStates = { ...cur };
      for (const id of correctIds) newStates[id] = applyAnswer(cur[id], true);
      for (const id of wrongIds) newStates[id] = applyAnswer(cur[id], false);
      return { ...prev, [code]: newStates };
    });
    setScreen((s) => {
      if (s.kind !== "session") return s;
      return {
        ...s,
        correct: s.correct + correctIds.length,
        total: s.total + correctIds.length + wrongIds.length,
      };
    });
  }

  function handleSessionComplete() {
    setScreen((s) => {
      if (s.kind !== "session") return s;
      return {
        kind: "results",
        code: s.code,
        correct: s.correct,
        total: s.total,
      };
    });
  }

  function handleReset() {
    if (!activePack) return;
    if (!confirm(`Reset ${activePack.name} progress?`)) return;
    resetStates(activePack.code);
    setStatesByLang((prev) => ({
      ...prev,
      [activePack.code]: loadStates(activePack.words, activePack.code),
    }));
  }

  return (
    <div className="min-h-dvh flex flex-col max-w-md mx-auto bg-paper sm:my-6 sm:border-2 sm:border-ink sm:shadow-[6px_6px_0_0_var(--color-ink)] overflow-hidden">
      {screen.kind === "picker" && (
        <LanguagePicker
          cards={pickerStats.cards}
          totalMastered={pickerStats.totalMastered}
          totalWords={pickerStats.totalWords}
          onPick={selectLang}
        />
      )}

      {screen.kind !== "picker" && activePack && activeStates && (
        <>
          <header className="px-5 pt-5 pb-4 border-b-2 border-ink bg-cream">
            <div className="flex items-center justify-between mb-3">
              <button
                onClick={goPicker}
                className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
                aria-label="Back to languages"
              >
                ← Home
              </button>
              <div className="text-sm font-bold tracking-[0.25em] text-ink uppercase">
                {activePack.name}
              </div>
              {screen.kind === "home" ? (
                <button
                  onClick={handleReset}
                  className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
                >
                  Reset
                </button>
              ) : (
                <span className="text-[10px] tracking-[0.2em] invisible">
                  Reset
                </span>
              )}
            </div>
            <MasteryBar
              mastered={activeMastered}
              total={activePack.words.length}
            />
          </header>

          <main className="flex-1 flex flex-col overflow-hidden bg-paper">
            {screen.kind === "home" && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10">
                <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
                  ── Ready? ──
                </div>
                <div className="text-4xl font-bold text-ink mb-2 leading-tight">
                  10-word
                  <br />
                  session
                </div>
                <div className="text-ink-soft tracking-wider mb-10 text-sm">
                  Match · Multiple choice · Review
                </div>
                <button
                  onClick={startSession}
                  className="w-full max-w-sm py-4 border-2 border-ink bg-accent text-paper font-bold tracking-[0.2em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
                >
                  Start session
                </button>
              </div>
            )}

            {screen.kind === "session" && (
              <SessionRunner
                session={screen.session}
                words={activePack.words}
                speechLang={activePack.speech_lang}
                onSlotAnswered={handleSlotAnswered}
                onSessionComplete={handleSessionComplete}
              />
            )}

            {screen.kind === "results" && (
              <Results
                correct={screen.correct}
                total={screen.total}
                mastered={activeMastered}
                totalWords={activePack.words.length}
                onNextSession={startSession}
                onHome={goPicker}
              />
            )}
          </main>
        </>
      )}
    </div>
  );
}
