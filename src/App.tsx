import { useEffect, useMemo, useState } from "react";
import type {
  Chapter,
  DifficultyMode,
  Exercise,
  ExerciseType,
  LangCode,
  LanguagePack,
  LangProgress,
  Session,
  Word,
  WordId,
  WordStates,
} from "./game/types";
import { loadMode, saveMode } from "./game/mode";
import { LANGUAGES, ALL_EXERCISES, getLanguage } from "./data/languages";
import {
  loadProgress,
  saveProgress,
  applyAnswer,
  resetProgress,
  chapterMasteredCount,
  isChapterComplete,
  totalMastered,
  totalWordCount,
} from "./game/state";
import { composeSession, composeReviewSession } from "./game/session";
import { primeVoices } from "./game/audio";
import { MasteryBar } from "./components/MasteryBar";
import { VerticalMasteryBar } from "./components/VerticalMasteryBar";
import { SessionRunner } from "./components/SessionRunner";
import { Results } from "./components/Results";
import { LanguagePicker } from "./components/LanguagePicker";
import { ExercisePicker } from "./components/ExercisePicker";
import { StampBook } from "./components/StampBook";
import { BackupRestore } from "./components/BackupRestore";

type ProgressByLang = Record<LangCode, LangProgress>;

const REVIEW_PASS_RATIO = 0.8;

type Screen =
  | { kind: "picker" }
  | { kind: "backup-restore" }
  | { kind: "exercise-picker"; code: LangCode }
  | { kind: "home"; code: LangCode; exercise: ExerciseType }
  | { kind: "stamp-book"; code: LangCode; exercise: ExerciseType }
  | {
      kind: "session";
      code: LangCode;
      exercise: ExerciseType;
      session: Session;
      correct: number;
      total: number;
      missedWordIds: WordId[];
    }
  | {
      kind: "results";
      code: LangCode;
      exercise: ExerciseType;
      sessionKind: Session["kind"];
      chapterNumber: number;
      correct: number;
      total: number;
      reviewPassed?: boolean;
      unlockedChapter?: number;
      missedWordIds?: WordId[];
    };

function getExercise(
  pack: LanguagePack,
  type: ExerciseType,
): Exercise | undefined {
  return pack.exercises.find((e) => e.type === type);
}

function allChaptersInPack(pack: LanguagePack): Chapter[] {
  return pack.exercises.flatMap((e) => e.chapters);
}

function initialProgress(): ProgressByLang {
  const out: ProgressByLang = {};
  for (const pack of LANGUAGES) {
    if (pack.available) {
      out[pack.code] = loadProgress(allChaptersInPack(pack), pack.code);
    }
  }
  return out;
}

function initialModes(): Record<LangCode, DifficultyMode> {
  const out: Record<LangCode, DifficultyMode> = {};
  for (const pack of LANGUAGES) {
    if (pack.available) out[pack.code] = loadMode(pack.code);
  }
  return out;
}

export default function App() {
  const [progressByLang, setProgressByLang] =
    useState<ProgressByLang>(initialProgress);
  const [modeByLang, setModeByLang] =
    useState<Record<LangCode, DifficultyMode>>(initialModes);
  const [screen, setScreen] = useState<Screen>({ kind: "picker" });

  const activeMode: DifficultyMode =
    activePackCode(screen) && modeByLang[activePackCode(screen) as string]
      ? modeByLang[activePackCode(screen) as string]
      : "simple";

  function toggleMode() {
    if (!activePack) return;
    const code = activePack.code;
    const next: DifficultyMode =
      (modeByLang[code] ?? "simple") === "simple" ? "hardcore" : "simple";
    setModeByLang((prev) => ({ ...prev, [code]: next }));
    saveMode(code, next);
  }

  useEffect(() => {
    primeVoices();
  }, []);

  useEffect(() => {
    for (const code in progressByLang) {
      saveProgress(progressByLang[code], code);
    }
  }, [progressByLang]);

  const activePack: LanguagePack | null = getActivePack(screen);
  // after-the-fact derived values use activePack below

  function getActivePack(s: Screen): LanguagePack | null {
    if (s.kind === "picker" || s.kind === "backup-restore") return null;
    return getLanguage(s.code) ?? null;
  }

  function activePackCode(s: Screen): string | null {
    if (s.kind === "picker" || s.kind === "backup-restore") return null;
    return s.code;
  }
  const activeProgress = activePack ? progressByLang[activePack.code] : null;

  const activeExercise: Exercise | null =
    activePack &&
    (screen.kind === "home" ||
      screen.kind === "stamp-book" ||
      screen.kind === "session" ||
      screen.kind === "results")
      ? (getExercise(activePack, screen.exercise) ?? null)
      : null;
  const activeChapter: Chapter | null =
    activeExercise && activeProgress
      ? (activeExercise.chapters.find(
          (c) => c.number === activeProgress.currentChapter,
        ) ?? null)
      : null;

  const activeChapterMastered =
    activeChapter && activeProgress
      ? chapterMasteredCount(activeChapter, activeProgress.wordStates)
      : 0;
  const activeChapterComplete =
    !!activeChapter &&
    !!activeProgress &&
    isChapterComplete(activeChapter, activeProgress.wordStates);
  const nextChapter =
    activeExercise && activeChapter
      ? (activeExercise.chapters.find(
          (c) => c.number === activeChapter.number + 1,
        ) ?? null)
      : null;

  // Overall numbers across the whole exercise (all chapters).
  const overallMastered =
    activeExercise && activeProgress
      ? totalMastered(activeExercise.chapters, activeProgress.wordStates)
      : 0;
  const overallTotal = activeExercise
    ? totalWordCount(activeExercise.chapters)
    : 0;

  const playableWords = useMemo(() => {
    if (!activeExercise || !activeChapter) return [];
    return activeExercise.chapters
      .filter((c) => c.number <= activeChapter.number)
      .flatMap((c) => c.words);
  }, [activeExercise, activeChapter]);

  const pickerStats = useMemo(() => {
    let totalMasteredAll = 0;
    let totalWords = 0;
    const cards = LANGUAGES.map((pack) => {
      const progress = progressByLang[pack.code];
      const packChapters = allChaptersInPack(pack);
      if (pack.available && progress) {
        totalMasteredAll += totalMastered(packChapters, progress.wordStates);
        totalWords += totalWordCount(packChapters);
      }
      const vocab = getExercise(pack, "vocabulary");
      const curChapter =
        progress && vocab
          ? (vocab.chapters.find((c) => c.number === progress.currentChapter) ??
            vocab.chapters[0] ??
            null)
          : (vocab?.chapters[0] ?? null);
      return {
        code: pack.code,
        name: pack.name,
        native_name: pack.native_name,
        available: pack.available,
        currentChapter: progress?.currentChapter ?? 1,
        totalChapters: vocab?.chapters.length ?? 0,
        chapterMastered:
          curChapter && progress
            ? chapterMasteredCount(curChapter, progress.wordStates)
            : 0,
        chapterTotal: curChapter ? curChapter.words.length : 0,
      };
    });
    return { cards, totalMasteredAll, totalWords };
  }, [progressByLang]);

  const exerciseCards = useMemo(() => {
    if (!activePack || !activeProgress) return [];
    return ALL_EXERCISES.map(({ type, name }) => {
      const exercise = getExercise(activePack, type);
      const available = !!exercise && exercise.chapters.length > 0;
      const chapters = exercise?.chapters ?? [];
      const curChapter = available
        ? (chapters.find((c) => c.number === activeProgress.currentChapter) ??
          chapters[0])
        : null;
      return {
        type,
        name,
        available,
        currentChapter: activeProgress.currentChapter,
        totalChapters: chapters.length,
        chapterMastered: curChapter
          ? chapterMasteredCount(curChapter, activeProgress.wordStates)
          : 0,
        chapterTotal: curChapter?.words.length ?? 0,
      };
    });
  }, [activePack, activeProgress]);

  function selectLang(code: LangCode) {
    setScreen({ kind: "exercise-picker", code });
  }

  function selectExercise(type: ExerciseType) {
    if (screen.kind !== "exercise-picker") return;
    setScreen({ kind: "home", code: screen.code, exercise: type });
  }

  function goPicker() {
    setScreen({ kind: "picker" });
  }

  function goExercisePicker() {
    if (!activePack) {
      setScreen({ kind: "picker" });
      return;
    }
    setScreen({ kind: "exercise-picker", code: activePack.code });
  }

  function openStampBook() {
    if (screen.kind === "home" || screen.kind === "stamp-book") {
      setScreen({
        kind: "stamp-book",
        code: screen.code,
        exercise: screen.exercise,
      });
    }
  }

  function closeStampBook() {
    if (screen.kind !== "stamp-book") return;
    setScreen({
      kind: "home",
      code: screen.code,
      exercise: screen.exercise,
    });
  }

  function openBackup() {
    setScreen({ kind: "backup-restore" });
  }

  function handleImport(imported: ProgressByLang) {
    setProgressByLang((prev) => {
      const next: ProgressByLang = { ...prev };
      for (const [code, p] of Object.entries(imported)) {
        const pack = getLanguage(code);
        if (!pack) continue;
        const chapters = allChaptersInPack(pack);
        const allIds = new Set(chapters.flatMap((c) => c.words.map((w) => w.id)));
        // Keep only word states whose IDs still exist in our deck.
        const wordStates: WordStates = {};
        for (const [id, state] of Object.entries(p.wordStates)) {
          if (allIds.has(id)) wordStates[id] = state;
        }
        next[code] = {
          wordStates,
          currentChapter: Math.max(
            1,
            Math.min(
              p.currentChapter,
              Math.max(1, chapters.length),
            ),
          ),
          sessionCounter:
            typeof (p as { sessionCounter?: unknown }).sessionCounter ===
            "number"
              ? (p as { sessionCounter: number }).sessionCounter
              : 0,
          points:
            typeof (p as { points?: unknown }).points === "number"
              ? (p as { points: number }).points
              : 0,
        };
      }
      // Re-hydrate any codes that weren't in the import to defaults.
      for (const pack of LANGUAGES) {
        if (pack.available && !next[pack.code]) {
          next[pack.code] = loadProgress(
            allChaptersInPack(pack),
            pack.code,
          );
        }
      }
      return next;
    });
  }

  function startSession() {
    if (!activePack || !activeProgress || !activeExercise || !activeChapter)
      return;
    const prior = activeExercise.chapters.filter(
      (c) => c.number < activeChapter.number,
    );
    // sessionCounter increments to N+1; the new session runs under that number
    // so the due-queue / applyAnswer both use N+1.
    const nextSessionNumber = activeProgress.sessionCounter + 1;
    const session = composeSession(
      activeChapter,
      prior,
      activeProgress.wordStates,
      nextSessionNumber,
    );
    const code = activePack.code;
    setProgressByLang((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      return {
        ...prev,
        [code]: { ...cur, sessionCounter: nextSessionNumber },
      };
    });
    setScreen({
      kind: "session",
      code: activePack.code,
      exercise: activeExercise.type,
      session,
      correct: 0,
      total: 0,
      missedWordIds: [],
    });
  }

  function startReview(priorityIds: WordId[] = []) {
    if (!activePack || !activeProgress || !activeExercise || !activeChapter)
      return;
    const chaptersUpTo = activeExercise.chapters.filter(
      (c) => c.number <= activeChapter.number,
    );
    const nextSessionNumber = activeProgress.sessionCounter + 1;
    const session = composeReviewSession(
      chaptersUpTo,
      activeProgress.wordStates,
      activeChapter.number,
      priorityIds,
      nextSessionNumber,
    );
    const code = activePack.code;
    setProgressByLang((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      return {
        ...prev,
        [code]: { ...cur, sessionCounter: nextSessionNumber },
      };
    });
    setScreen({
      kind: "session",
      code: activePack.code,
      exercise: activeExercise.type,
      session,
      correct: 0,
      total: 0,
      missedWordIds: [],
    });
  }

  function handleSlotAnswered(
    correctIds: WordId[],
    wrongIds: WordId[],
    typedInTarget: boolean,
  ) {
    if (!activePack) return;
    const code = activePack.code;
    setProgressByLang((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      const nextStates: WordStates = { ...cur.wordStates };
      for (const id of correctIds)
        nextStates[id] = applyAnswer(
          cur.wordStates[id],
          true,
          cur.sessionCounter,
          typedInTarget,
        );
      for (const id of wrongIds)
        nextStates[id] = applyAnswer(
          cur.wordStates[id],
          false,
          cur.sessionCounter,
          typedInTarget,
        );
      return { ...prev, [code]: { ...cur, wordStates: nextStates } };
    });
    setScreen((s) => {
      if (s.kind !== "session") return s;
      return {
        ...s,
        correct: s.correct + correctIds.length,
        total: s.total + correctIds.length + wrongIds.length,
        missedWordIds: [...s.missedWordIds, ...wrongIds],
      };
    });
  }

  function handleSessionComplete() {
    setScreen((s) => {
      if (s.kind !== "session") return s;
      const sessionKind = s.session.kind;
      const chapterNum = s.session.chapterNumber;

      const ratio = s.total > 0 ? s.correct / s.total : 0;
      const reviewPassed =
        sessionKind === "review" ? ratio >= REVIEW_PASS_RATIO : undefined;

      let unlockedChapter: number | undefined;
      if (sessionKind === "review" && reviewPassed) {
        const pack = getLanguage(s.code);
        const exercise = pack ? getExercise(pack, s.exercise) : null;
        if (exercise?.chapters.some((c) => c.number === chapterNum + 1)) {
          unlockedChapter = chapterNum + 1;
        }
      }

      // Deduplicate missed IDs — only matters on a failed review.
      const missedWordIds =
        sessionKind === "review" && reviewPassed === false
          ? Array.from(new Set(s.missedWordIds))
          : undefined;

      return {
        kind: "results",
        code: s.code,
        exercise: s.exercise,
        sessionKind,
        chapterNumber: chapterNum,
        correct: s.correct,
        total: s.total,
        reviewPassed,
        unlockedChapter,
        missedWordIds,
      };
    });
  }

  function handleResultsPrimary() {
    if (screen.kind !== "results") return;

    if (screen.sessionKind === "review") {
      if (screen.reviewPassed && typeof screen.unlockedChapter === "number") {
        const code = screen.code;
        const unlocked = screen.unlockedChapter;
        setProgressByLang((prev) => {
          const cur = prev[code];
          if (!cur) return prev;
          return { ...prev, [code]: { ...cur, currentChapter: unlocked } };
        });
        setScreen({ kind: "home", code, exercise: screen.exercise });
      } else if (screen.reviewPassed) {
        // Pass but nothing to unlock.
        setScreen({
          kind: "home",
          code: screen.code,
          exercise: screen.exercise,
        });
      } else {
        // Failed review — retry, seeded with the words that were missed.
        startReview(screen.missedWordIds ?? []);
      }
      return;
    }

    // Normal session finished. If it just pushed the chapter over 80% and
    // there's a next chapter, route into the review.
    if (activeExercise && activeProgress) {
      const chapter = activeExercise.chapters.find(
        (c) => c.number === screen.chapterNumber,
      );
      const complete =
        chapter && isChapterComplete(chapter, activeProgress.wordStates);
      const next =
        chapter &&
        activeExercise.chapters.find((c) => c.number === chapter.number + 1);
      if (complete && next) {
        startReview();
        return;
      }
    }
    startSession();
  }

  function handleReset() {
    if (!activePack) return;
    if (!confirm(`Reset all ${activePack.name} progress?`)) return;
    resetProgress(activePack.code);
    setProgressByLang((prev) => ({
      ...prev,
      [activePack.code]: loadProgress(
        allChaptersInPack(activePack),
        activePack.code,
      ),
    }));
  }

  const showChapterLayout =
    (screen.kind === "home" ||
      screen.kind === "session" ||
      screen.kind === "results") &&
    activePack &&
    activeProgress &&
    activeExercise &&
    activeChapter;

  return (
    <div className="min-h-dvh flex flex-col max-w-md mx-auto bg-paper sm:my-6 sm:border-2 sm:border-ink sm:shadow-[6px_6px_0_0_var(--color-ink)] overflow-hidden">
      {screen.kind === "picker" && (
        <LanguagePicker
          cards={pickerStats.cards}
          totalMastered={pickerStats.totalMasteredAll}
          totalWords={pickerStats.totalWords}
          onPick={selectLang}
          onOpenBackup={openBackup}
        />
      )}

      {screen.kind === "backup-restore" && (
        <BackupRestore
          progressByLang={progressByLang}
          onBack={goPicker}
          onImport={handleImport}
        />
      )}

      {screen.kind === "exercise-picker" && activePack && (
        <ExercisePicker
          languageName={activePack.name}
          nativeName={activePack.native_name}
          cards={exerciseCards}
          onBack={goPicker}
          onPick={selectExercise}
        />
      )}

      {screen.kind === "stamp-book" &&
        activePack &&
        activeExercise &&
        activeProgress && (
          <StampBook
            languageName={activePack.name}
            chapters={activeExercise.chapters}
            wordStates={activeProgress.wordStates}
            currentChapterNumber={activeProgress.currentChapter}
            speechLang={activePack.speech_lang}
            onBack={closeStampBook}
          />
        )}

      {showChapterLayout && activeChapter && activePack && activeProgress && activeExercise && (
        <div className="flex flex-1 min-h-0">
          <VerticalMasteryBar
            mastered={activeChapterMastered}
            total={activeChapter.words.length}
          />
          <div className="flex-1 flex flex-col overflow-hidden">
            <header className="px-5 pt-5 pb-4 border-b-2 border-ink bg-cream">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={goExercisePicker}
                  className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent"
                  aria-label="Back to exercises"
                >
                  ← Exercises
                </button>
                <div className="text-sm font-bold tracking-[0.25em] text-ink uppercase">
                  {activePack.name} · Ch {activeChapter.number}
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
              <div className="text-[10px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-1">
                Overall · {overallMastered} / {overallTotal}
              </div>
              <MasteryBar mastered={overallMastered} total={overallTotal} />
              {screen.kind === "home" && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    onClick={openStampBook}
                    className="text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent flex items-center gap-1.5"
                  >
                    <span>📖 Stamp book</span>
                    <span className="text-ink-faint">→</span>
                  </button>
                  <button
                    onClick={toggleMode}
                    className="text-[10px] font-bold tracking-[0.2em] uppercase hover:text-accent flex items-center gap-1 border border-ink px-2 py-1"
                    title="Switch between simple (type English) and hardcore (type Arabic/Hindi)"
                  >
                    <span className="text-ink-soft">Mode:</span>
                    <span className="text-ink">
                      {activeMode === "hardcore" ? "Hardcore" : "Simple"}
                    </span>
                    <span className="text-ink-faint">⇄</span>
                  </button>
                </div>
              )}
            </header>

            <main className="flex-1 flex flex-col overflow-hidden bg-paper">
              {screen.kind === "home" && (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10">
                  {activeChapterComplete && nextChapter ? (
                    <>
                      <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
                        ── Chapter {activeChapter.number} complete ──
                      </div>
                      <div className="text-3xl font-bold text-ink mb-2 leading-tight">
                        Review to
                        <br />
                        unlock Ch {nextChapter.number}
                      </div>
                      <div className="text-ink-soft tracking-wider mb-10 text-sm">
                        10 words from Chapters 1–{activeChapter.number} · pass 80%
                      </div>
                      <button
                        onClick={() => startReview()}
                        className="w-full max-w-sm py-4 border-2 border-ink bg-accent text-paper font-bold tracking-[0.2em] uppercase shadow-[3px_3px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none transition-all"
                      >
                        Start review
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="text-[11px] font-bold tracking-[0.2em] text-ink-soft uppercase mb-3">
                        ── Chapter {activeChapter.number} ──
                      </div>
                      {activeChapterComplete && !nextChapter && (
                        <div className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase mb-3 border-2 border-accent px-3 py-1.5">
                          ★ All available chapters mastered
                        </div>
                      )}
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
                        {activeChapterComplete
                          ? "Keep practicing"
                          : "Start session"}
                      </button>
                    </>
                  )}
                </div>
              )}

              {screen.kind === "session" && (
                <>
                  {screen.session.kind === "review" && (
                    <div className="px-5 pt-3 pb-1 text-center text-[10px] font-bold tracking-[0.25em] text-accent uppercase">
                      Review · Ch 1–{screen.session.chapterNumber} · pass 80%
                    </div>
                  )}
                  <SessionRunner
                    session={screen.session}
                    words={playableWords}
                    speechLang={activePack.speech_lang}
                    langCode={activePack.code}
                    direction={activePack.direction ?? "ltr"}
                    mode={activeMode}
                    onSlotAnswered={handleSlotAnswered}
                    onSessionComplete={handleSessionComplete}
                  />
                </>
              )}

              {screen.kind === "results" &&
                (() => {
                  const resultsChapter =
                    activeExercise.chapters.find(
                      (c) => c.number === screen.chapterNumber,
                    ) ?? activeChapter;
                  const resultsComplete = isChapterComplete(
                    resultsChapter,
                    activeProgress.wordStates,
                  );
                  const resultsNext = activeExercise.chapters.find(
                    (c) => c.number === resultsChapter.number + 1,
                  );
                  const reviewReady =
                    screen.sessionKind === "normal" &&
                    resultsComplete &&
                    !!resultsNext;

                  // Resolve missed IDs to full Word objects for display.
                  const wordsById = new Map<WordId, Word>();
                  for (const w of playableWords) wordsById.set(w.id, w);
                  const missedWords: Word[] = (screen.missedWordIds ?? [])
                    .map((id) => wordsById.get(id))
                    .filter((w): w is Word => !!w);

                  return (
                    <Results
                      correct={screen.correct}
                      total={screen.total}
                      chapterNumber={screen.chapterNumber}
                      chapterMastered={chapterMasteredCount(
                        resultsChapter,
                        activeProgress.wordStates,
                      )}
                      chapterTotal={resultsChapter.words.length}
                      sessionKind={screen.sessionKind}
                      reviewPassed={screen.reviewPassed}
                      unlockedChapter={screen.unlockedChapter}
                      reviewReady={reviewReady}
                      nextChapterNumber={resultsNext?.number}
                      missedWords={missedWords}
                      speechLang={activePack.speech_lang}
                      onPrimary={handleResultsPrimary}
                      onHome={goPicker}
                    />
                  );
                })()}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
