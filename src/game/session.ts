import type {
  Chapter,
  Session,
  SessionSlot,
  Word,
  WordId,
  WordStates,
} from "./types";
import { isFullyMastered } from "./state";

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}

function takeInto(
  target: Word[],
  need: number,
  pool: Word[],
  used: Set<WordId>,
): void {
  if (target.length >= need) return;
  const avail = pool.filter((w) => !used.has(w.id));
  const chosen = pick(avail, need - target.length);
  for (const w of chosen) {
    target.push(w);
    used.add(w.id);
  }
}

/** Words whose dueAtSession has arrived or passed, sorted oldest-due first. */
function dueWords(
  pool: Word[],
  states: WordStates,
  currentSession: number,
): Word[] {
  return pool
    .filter((w) => {
      const s = states[w.id];
      return s && s.dueAtSession !== null && s.dueAtSession <= currentSession;
    })
    .sort((a, b) => {
      const da = states[a.id]?.dueAtSession ?? 0;
      const db = states[b.id]?.dueAtSession ?? 0;
      return da - db;
    });
}

/**
 * A normal session, scoped to a single chapter. v0.3 behavior:
 *
 *   1. Fully-mastered words (spec's "mastered": survived 35-session rung +
 *      typed correct) are excluded from regular sessions entirely — they only
 *      surface at scheduled reviews and in cumulative-chapter reviews (B4).
 *   2. Due words (spaced-rep ladder says they're due now) get priority across
 *      slots. Chapter/prior-chapter fills take over after due words are placed.
 *   3. Matching still prefers truly-new words (the chapter's `new` pool).
 */
export function composeSession(
  chapter: Chapter,
  priorChapters: Chapter[],
  states: WordStates,
  currentSession: number = 0,
): Session {
  const chapterWords = chapter.words;
  const priorWords = priorChapters.flatMap((c) => c.words);
  const allSoFar = [...chapterWords, ...priorWords];

  // B4: exclude fully-mastered words from the regular pool (they live in
  // scheduled reviews only). They can still surface via the due-queue though —
  // surviving a 35-session rung keeps them sitting with dueAtSession = N + 35.
  const regularPool = allSoFar.filter((w) => {
    const s = states[w.id];
    return !(s && isFullyMastered(s));
  });

  const byStatus = (pool: Word[], status: "new" | "learning" | "mastered") =>
    pool.filter((w) => states[w.id]?.status === status);

  const due = dueWords(allSoFar, states, currentSession);
  const newInChapter = byStatus(chapterWords, "new");
  const learningInChapter = byStatus(chapterWords, "learning");
  const masteredInChapter = byStatus(chapterWords, "mastered").filter((w) => {
    const s = states[w.id];
    return !(s && isFullyMastered(s));
  });
  const priorLearning = byStatus(priorWords, "learning");
  const priorMastered = byStatus(priorWords, "mastered").filter((w) => {
    const s = states[w.id];
    return !(s && isFullyMastered(s));
  });

  const used = new Set<WordId>();
  const slots: SessionSlot[] = [];

  // Matching — 4 words. Prefer new (introduces), then due overflow, then any
  // learning backfill.
  const matching: Word[] = [];
  takeInto(matching, 4, newInChapter, used);
  takeInto(matching, 4, due, used);
  takeInto(matching, 4, learningInChapter, used);
  takeInto(matching, 4, priorLearning, used);
  takeInto(matching, 4, regularPool, used);
  if (matching.length === 4) {
    slots.push({
      wordIds: matching.map((w) => w.id),
      mode: "matching",
      answered: false,
      correctIds: [],
    });
  }

  // MCQ × 5 — due first (spaced-rep priority), then near-mastery in chapter,
  // then fresh learning, then chapter new, then prior learning.
  const nearMastery = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) >= 1,
  );
  const freshLearning = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) === 0,
  );
  const mcq: Word[] = [];
  takeInto(mcq, 5, due, used);
  takeInto(mcq, 5, nearMastery, used);
  takeInto(mcq, 5, freshLearning, used);
  takeInto(mcq, 5, newInChapter, used);
  takeInto(mcq, 5, priorLearning, used);
  takeInto(mcq, 5, regularPool, used);
  for (const w of mcq) {
    slots.push({
      wordIds: [w.id],
      mode: "mcq",
      answered: false,
      correctIds: [],
    });
  }

  // Reverse-type × 1 — due first, then mastered-in-chapter review, then any.
  const reverseNear = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) >= 1,
  );
  const reverse: Word[] = [];
  takeInto(reverse, 1, due, used);
  takeInto(reverse, 1, masteredInChapter, used);
  takeInto(reverse, 1, priorMastered, used);
  takeInto(reverse, 1, reverseNear, used);
  takeInto(reverse, 1, learningInChapter, used);
  takeInto(reverse, 1, regularPool, used);
  for (const w of reverse) {
    slots.push({
      wordIds: [w.id],
      mode: "reverse_type",
      answered: false,
      correctIds: [],
    });
  }

  return {
    kind: "normal",
    chapterNumber: chapter.number,
    slots,
    currentIndex: 0,
    startedAt: Date.now(),
  };
}

/**
 * A review session, drawn from all chapters up to and including the one just
 * completed. Prefers mastered-status words (so they stay sharp).
 *
 * If `priorityIds` is supplied (e.g. words missed in a failed review), those
 * words are seeded first so the retry starts with exactly what was missed.
 *
 * The weighted composition per spec §13 (40% Achilles / 30% latest / 30% earlier)
 * and the length scaling (15/20/25) arrive in a later v0.3 pass — this one keeps
 * the current 10-word shape but respects priorityIds + due-queue.
 */
export function composeReviewSession(
  chaptersUpToCompleted: Chapter[],
  states: WordStates,
  completedChapterNumber: number,
  priorityIds: WordId[] = [],
  currentSession: number = 0,
): Session {
  const pool = chaptersUpToCompleted.flatMap((c) => c.words);
  const priorityWords = priorityIds
    .map((id) => pool.find((w) => w.id === id))
    .filter((w): w is Word => !!w);
  const due = dueWords(pool, states, currentSession);
  const mastered = pool.filter((w) => states[w.id]?.status === "mastered");
  const learning = pool.filter((w) => states[w.id]?.status === "learning");

  const used = new Set<WordId>();
  const slots: SessionSlot[] = [];

  // Matching — priority (missed-on-fail) > due > mastered > learning > any.
  const matching: Word[] = [];
  takeInto(matching, 4, priorityWords, used);
  takeInto(matching, 4, due, used);
  takeInto(matching, 4, mastered, used);
  takeInto(matching, 4, learning, used);
  takeInto(matching, 4, pool, used);
  if (matching.length === 4) {
    slots.push({
      wordIds: matching.map((w) => w.id),
      mode: "matching",
      answered: false,
      correctIds: [],
    });
  }

  // MCQ × 5
  const mcq: Word[] = [];
  takeInto(mcq, 5, priorityWords, used);
  takeInto(mcq, 5, due, used);
  takeInto(mcq, 5, mastered, used);
  takeInto(mcq, 5, learning, used);
  takeInto(mcq, 5, pool, used);
  for (const w of mcq) {
    slots.push({
      wordIds: [w.id],
      mode: "mcq",
      answered: false,
      correctIds: [],
    });
  }

  // Reverse-type × 1
  const reverse: Word[] = [];
  takeInto(reverse, 1, priorityWords, used);
  takeInto(reverse, 1, due, used);
  takeInto(reverse, 1, mastered, used);
  takeInto(reverse, 1, learning, used);
  takeInto(reverse, 1, pool, used);
  for (const w of reverse) {
    slots.push({
      wordIds: [w.id],
      mode: "reverse_type",
      answered: false,
      correctIds: [],
    });
  }

  return {
    kind: "review",
    chapterNumber: completedChapterNumber,
    slots,
    currentIndex: 0,
    startedAt: Date.now(),
  };
}

export function buildOptions(
  target: Word,
  allWords: Word[],
  count: number,
): Word[] {
  // Filter by id AND by target string so that homograph pairs (skin/leather in
  // Arabic, गर्मी summer/heat in Hindi, etc.) never appear as options in the
  // same question.
  const distractors = pick(
    allWords.filter((w) => w.id !== target.id && w.target !== target.target),
    count - 1,
  );
  return shuffle([target, ...distractors]);
}

export function shuffleWords(arr: Word[]): Word[] {
  return shuffle(arr);
}
