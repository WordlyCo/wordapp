import { DIFFICULTY_LEVELS } from "@/src/stores/enums";
import { Word } from "@/src/types/words";

/** What a right answer about this word earns. */
export const diamondsFor = (word: Word) => {
  if (word.difficultyLevel === DIFFICULTY_LEVELS.ADVANCED) return 3;
  if (word.difficultyLevel === DIFFICULTY_LEVELS.INTERMEDIATE) return 2;
  return 1;
};
