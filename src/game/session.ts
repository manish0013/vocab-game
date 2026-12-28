import type {
  Word,
  WordId,
  WordStates,
  Session,
  SessionSlot,
  Chapter,
} from "./types";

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

/**
 * A normal session, scoped to a single chapter. Words from prior chapters
 * can backfill if the current chapter can't fill a slot.
 */
export function composeSession(
  chapter: Chapter,
  priorChapters: Chapter[],
  states: WordStates,
): Session {
  const chapterWords = chapter.words;
  const inChapter = (status: "new" | "learning" | "mastered") =>
    chapterWords.filter((w) => states[w.id]?.status === status);

  const newInChapter = inChapter("new");
  const learningInChapter = inChapter("learning");
  const masteredInChapter = inChapter("mastered");
  const priorLearning = priorChapters.flatMap((c) =>
    c.words.filter((w) => states[w.id]?.status === "learning"),
  );
  const priorMastered = priorChapters.flatMap((c) =>
    c.words.filter((w) => states[w.id]?.status === "mastered"),
  );

  const used = new Set<WordId>();
  const slots: SessionSlot[] = [];

  // Matching — 4 new words (prefer chapter, then prior-chapter learning, then any)
  const matching: Word[] = [];
  takeInto(matching, 4, newInChapter, used);
  takeInto(matching, 4, learningInChapter, used);
  takeInto(matching, 4, priorLearning, used);
  takeInto(matching, 4, chapterWords, used);
  if (matching.length === 4) {
    slots.push({
      wordIds: matching.map((w) => w.id),
      mode: "matching",
      answered: false,
      correctIds: [],
    });
  }

  // MCQ × 5 — current-chapter learning, near-mastery first
  const nearMastery = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) >= 1,
  );
  const freshLearning = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) === 0,
  );
  const mcq: Word[] = [];
  takeInto(mcq, 5, nearMastery, used);
  takeInto(mcq, 5, freshLearning, used);
  takeInto(mcq, 5, newInChapter, used);
  takeInto(mcq, 5, priorLearning, used);
  takeInto(mcq, 5, chapterWords, used);
  for (const w of mcq) {
    slots.push({
      wordIds: [w.id],
      mode: "mcq",
      answered: false,
      correctIds: [],
    });
  }

  // Reverse-type × 1 — target → English, typed. Prefer mastered (true review),
  // then near-mastery learning, then any learning or chapter word.
  const reverseNear = learningInChapter.filter(
    (w) => (states[w.id]?.streak ?? 0) >= 1,
  );
  const reverse: Word[] = [];
  takeInto(reverse, 1, masteredInChapter, used);
  takeInto(reverse, 1, priorMastered, used);
  takeInto(reverse, 1, reverseNear, used);
  takeInto(reverse, 1, learningInChapter, used);
  takeInto(reverse, 1, chapterWords, used);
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
 * A review session, drawn from all chapters up to and including the one
 * just completed. Prefers mastered words (so they stay sharp).
 *
 * If `priorityIds` is supplied (e.g. words missed in a failed review), those
 * words are seeded first so the retry starts with exactly what was missed.
 */
export function composeReviewSession(
  chaptersUpToCompleted: Chapter[],
  states: WordStates,
  completedChapterNumber: number,
  priorityIds: WordId[] = [],
): Session {
  const pool = chaptersUpToCompleted.flatMap((c) => c.words);
  const priorityWords = priorityIds
    .map((id) => pool.find((w) => w.id === id))
    .filter((w): w is Word => !!w);
  const mastered = pool.filter((w) => states[w.id]?.status === "mastered");
  const learning = pool.filter((w) => states[w.id]?.status === "learning");

  const used = new Set<WordId>();
  const slots: SessionSlot[] = [];

  // Matching — seed with priority (missed) words first, then prefer mastered.
  const matching: Word[] = [];
  takeInto(matching, 4, priorityWords, used);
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

  // MCQ × 5 — priority words first, then mastered-preferred
  const mcq: Word[] = [];
  takeInto(mcq, 5, priorityWords, used);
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
