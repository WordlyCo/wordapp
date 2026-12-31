export type Level = {
  level: number;
  name: string;
  topLevel: number;
  /** Words got right at this level or above, and how many it takes to move up. */
  learned: number;
  needed: number;
};

export type CheckAnswer = {
  wordId: number;
  /** Empty means "I don't know". */
  answer: string;
};

/** The next question or, at the end, the result. */
export type CheckStep = {
  number: number;
  total: number;
  question: { wordId: number; word: string; options: string[] } | null;
  result: Level | null;
};
