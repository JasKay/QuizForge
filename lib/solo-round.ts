// A fresh solo round always provides a full set of hearts. No cooldown.
export const soloRoundSize = 5;
export const quickRoundSize = 10;
export function remainingHearts(length: number, answered: number, correct: number) {
  return Math.max(0, length - Math.max(0, answered - correct));
}
