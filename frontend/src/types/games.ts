export type Friend = {
  id: number;
  username: string;
  profilePictureUrl: string | null;
};

export type Friends = {
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
};

export type FakeCard = {
  wordId: number;
  word: string;
  partOfSpeech: string | null;
  /** Real or fake: only the server knows. */
  definition: string;
};

export type FakeResult = {
  correct: boolean;
  fact: boolean;
  /** The real one. */
  definition: string;
  /** The friend who wrote the fake. */
  author: string | null;
  authorId: number | null;
  /** For reporting the fake. */
  fakeId: number | null;
  reward: number;
};

export type ReportReason = "offensive" | "harassment" | "spam" | "other";

export type ScoredSentence = {
  sentence: string;
  score: number;
  reason: string;
};

export type Duel = {
  id: number;
  word: string;
  partOfSpeech: string | null;
  definition: string;
  opponent: string;
  mine: ScoredSentence | null;
  /** Only once both have played. */
  theirs: ScoredSentence | null;
  opponentPlayed: boolean;
  result: "won" | "lost" | "draw" | null;
  reward: number;
};

export type Duels = {
  /** False until the server has an OpenAI key. */
  available: boolean;
  sentencesLeft: number;
  duels: Duel[];
};
