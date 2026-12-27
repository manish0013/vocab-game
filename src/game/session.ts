import type {
  Word,
  WordId,
  WordStates,
  Session,
  SessionSlot,
  Status,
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

export function composeSession(words: Word[], states: WordStates): Session {
  const byStatus = (s: Status) =>
    words.filter((w) => states[w.id]?.status === s);

  const newPool = byStatus("new");
  const learningPool = byStatus("learning");
  const masteredPool = byStatus("mastered");

  const used = new Set<WordId>();
  const slots: SessionSlot[] = [];

  // --- Matching: 4 words (prefer new, backfill learning, then any) ---
  const matching: Word[] = [];
  takeInto(matching, 4, newPool, used);
  takeInto(matching, 4, learningPool, used);
  takeInto(matching, 4, words, used);
  if (matching.length === 4) {
    slots.push({
      wordIds: matching.map((w) => w.id),
      mode: "matching",
      answered: false,
      correctIds: [],
    });
  }

  // --- MCQ: 4 learning words with streak < 2 ---
  const mcqSoft = learningPool.filter(
    (w) => (states[w.id]?.streak ?? 0) < 2,
  );
  const mcq: Word[] = [];
  takeInto(mcq, 4, mcqSoft, used);
  takeInto(mcq, 4, learningPool, used);
  takeInto(mcq, 4, newPool, used);
  takeInto(mcq, 4, words, used);
  for (const w of mcq) {
    slots.push({
      wordIds: [w.id],
      mode: "mcq",
      answered: false,
      correctIds: [],
    });
  }

  // --- Hard MCQ: 1 learning word with streak >= 2 ---
  const hardCandidates = learningPool.filter(
    (w) => (states[w.id]?.streak ?? 0) >= 2,
  );
  const hard: Word[] = [];
  takeInto(hard, 1, hardCandidates, used);
  takeInto(hard, 1, learningPool, used);
  takeInto(hard, 1, words, used);
  for (const w of hard) {
    slots.push({
      wordIds: [w.id],
      mode: "hard_mcq",
      answered: false,
      correctIds: [],
    });
  }

  // --- Review: 1 mastered word (MCQ format) ---
  const review: Word[] = [];
  takeInto(review, 1, masteredPool, used);
  takeInto(review, 1, learningPool, used);
  takeInto(review, 1, words, used);
  for (const w of review) {
    slots.push({
      wordIds: [w.id],
      mode: "mcq",
      answered: false,
      correctIds: [],
    });
  }

  return {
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
  const distractors = pick(
    allWords.filter((w) => w.id !== target.id),
    count - 1,
  );
  return shuffle([target, ...distractors]);
}

export function shuffleWords(arr: Word[]): Word[] {
  return shuffle(arr);
}
