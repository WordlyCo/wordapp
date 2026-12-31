import { Word } from "@/src/types/words";

const MAX_SCORE = 5;
export const MAX_POINTS = MAX_SCORE * 2;

export type CardLevel = "New" | "Bronze" | "Silver" | "Gold";

/** Knowing a word and using it count the same, up to 5 points each. */
export const cardPoints = (word: Word): number =>
  Math.min(word.wordProgress?.recognitionMasteryScore ?? 0, MAX_SCORE) +
  Math.min(word.wordProgress?.usageMasteryScore ?? 0, MAX_SCORE);

export const cardLevel = (points: number): CardLevel => {
  if (points >= 8) return "Gold";
  if (points >= 4) return "Silver";
  return points > 0 ? "Bronze" : "New";
};
