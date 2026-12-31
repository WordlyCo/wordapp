import { Word } from "./words";

export type HeistClue = {
  kind: "opposite" | "similar" | "sentence" | "meaning" | "letters";
  text: string;
};

/** Today's Word Heist, as far as this player has got. */
export type Heist = {
  day: string;
  nextAt: string;
  clues: HeistClue[];
  totalClues: number;
  /** How long the word is. */
  letters: number;
  /** An empty string is a pass. */
  guesses: string[];
  finished: boolean;
  solved: boolean;
  reward: number;
  /** Diamonds for solving it right now. */
  nextReward: number;
  solvers: number;
  /** Only once the round is over. */
  word: Word | null;
};
