import { useEffect, useMemo, useState } from "react";
import type {
  Chapter,
  Exercise,
  ExerciseType,
  LangCode,
  LanguagePack,
  LangProgress,
  Session,
  WordId,
  WordStates,
} from "./game/types";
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
import { SessionRunner } from "./components/SessionRunner";
import { Results } from "./components/Results";
import { LanguagePicker } from "./components/LanguagePicker";
import { ExercisePicker } from "./components/ExercisePicker";
import { StampBook } from "./components/StampBook";

type ProgressByLang = Record<LangCode, LangProgress>;

type Screen =
  | { kind: "picker" }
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
    }
  | {
      kind: "results";
      code: LangCode;
      exercise: ExerciseType;
      sessionKind: Session["kind"];
      chapterNumber: number;
      correct: number;
      total: number;
      unlockedChapter?: number;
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
      // Progress key is language-level for now (vocabulary is the only active
      // exercise). When Grammar/Reading add words, split keys per exercise.
      out[pack.code] = loadProgress(allChaptersInPack(pack), pack.code);
    }
  }
  return out;
}

export default function App() {
  const [progressByLang, setProgressByLang] =
    useState<ProgressByLang>(initialProgress);
  const [screen, setScreen] = useState<Screen>({ kind: "picker" });

  useEffect(() => {
    primeVoices();
  }, []);

  useEffect(() => {
    for (const code in progressByLang) {
      saveProgress(progressByLang[code], code);
    }
  }, [progressByLang]);

  const activePack: LanguagePack | null =
    screen.kind !== "picker" ? (getLanguage(screen.code) ?? null) : null;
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

  // Distractor + audio pool: every word in every chapter of the active exercise
  // up to (and including) the active chapter. Avoids leaking future-chapter
  // words into MCQ options.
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
      // For the picker card, show vocabulary chapter progress (that's the
      // headline exercise for now).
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
        chapterMastered:
          curChapter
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

  function startSession() {
    if (!activePack || !activeProgress || !activeExercise || !activeChapter)
      return;
    const prior = activeExercise.chapters.filter(
      (c) => c.number < activeChapter.number,
    );
    const session = composeSession(
      activeChapter,
      prior,
      activeProgress.wordStates,
    );
    setScreen({
      kind: "session",
      code: activePack.code,
      exercise: activeExercise.type,
      session,
      correct: 0,
      total: 0,
    });
  }

  function startReview() {
    if (!activePack || !activeProgress || !activeExercise || !activeChapter)
      return;
    const chaptersUpTo = activeExercise.chapters.filter(
      (c) => c.number <= activeChapter.number,
    );
    const session = composeReviewSession(
      chaptersUpTo,
      activeProgress.wordStates,
      activeChapter.number,
    );
    setScreen({
      kind: "session",
      code: activePack.code,
      exercise: activeExercise.type,
      session,
      correct: 0,
      total: 0,
    });
  }

  function handleSlotAnswered(correctIds: WordId[], wrongIds: WordId[]) {
    if (!activePack) return;
    const code = activePack.code;
    setProgressByLang((prev) => {
      const cur = prev[code];
      if (!cur) return prev;
      const nextStates: WordStates = { ...cur.wordStates };
      for (const id of correctIds)
        nextStates[id] = applyAnswer(cur.wordStates[id], true);
      for (const id of wrongIds)
        nextStates[id] = applyAnswer(cur.wordStates[id], false);
      return { ...prev, [code]: { ...cur, wordStates: nextStates } };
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
      const sessionKind = s.session.kind;
      const chapterNum = s.session.chapterNumber;

      let unlockedChapter: number | undefined;
      if (sessionKind === "review") {
        const pack = getLanguage(s.code);
        const exercise = pack ? getExercise(pack, s.exercise) : null;
        if (exercise?.chapters.some((c) => c.number === chapterNum + 1)) {
          unlockedChapter = chapterNum + 1;
        }
      }

      return {
        kind: "results",
        code: s.code,
        exercise: s.exercise,
        sessionKind,
        chapterNumber: chapterNum,
        correct: s.correct,
        total: s.total,
        unlockedChapter,
      };
    });
  }

  function handleResultsPrimary() {
    if (screen.kind !== "results") return;
    if (
      screen.sessionKind === "review" &&
      typeof screen.unlockedChapter === "number"
    ) {
      const code = screen.code;
      const unlocked = screen.unlockedChapter;
      setProgressByLang((prev) => {
        const cur = prev[code];
        if (!cur) return prev;
        return { ...prev, [code]: { ...cur, currentChapter: unlocked } };
      });
      setScreen({
        kind: "home",
        code: screen.code,
        exercise: screen.exercise,
      });
    } else if (screen.sessionKind === "review") {
      setScreen({
        kind: "home",
        code: screen.code,
        exercise: screen.exercise,
      });
    } else {
      startSession();
    }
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

  return (
    <div className="min-h-dvh flex flex-col max-w-md mx-auto bg-paper sm:my-6 sm:border-2 sm:border-ink sm:shadow-[6px_6px_0_0_var(--color-ink)] overflow-hidden">
      {screen.kind === "picker" && (
        <LanguagePicker
          cards={pickerStats.cards}
          totalMastered={pickerStats.totalMasteredAll}
          totalWords={pickerStats.totalWords}
          onPick={selectLang}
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

      {(screen.kind === "home" ||
        screen.kind === "session" ||
        screen.kind === "results") &&
        activePack &&
        activeProgress &&
        activeExercise &&
        activeChapter && (
          <>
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
              <MasteryBar
                mastered={activeChapterMastered}
                total={activeChapter.words.length}
              />
              {screen.kind === "home" && (
                <button
                  onClick={openStampBook}
                  className="mt-3 w-full text-[10px] font-bold text-ink-soft tracking-[0.2em] uppercase hover:text-accent flex items-center justify-center gap-1.5"
                >
                  <span>📖 Stamp book</span>
                  <span className="text-ink-faint">→</span>
                </button>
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
                        10 words from Chapters 1–{activeChapter.number}
                      </div>
                      <button
                        onClick={startReview}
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
                      Review · Ch 1–{screen.session.chapterNumber}
                    </div>
                  )}
                  <SessionRunner
                    session={screen.session}
                    words={playableWords}
                    speechLang={activePack.speech_lang}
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
                      unlockedChapter={screen.unlockedChapter}
                      reviewReady={reviewReady}
                      nextChapterNumber={resultsNext?.number}
                      onPrimary={handleResultsPrimary}
                      onHome={goPicker}
                    />
                  );
                })()}
            </main>
          </>
        )}
    </div>
  );
}
