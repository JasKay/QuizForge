import { randomInt } from "node:crypto";
import { duelLength, type BotDifficulty } from "./duels";
import type { PrivateRankedQuestion } from "./league-questions";

const names = ["Orbit", "Pixel", "Pip", "Rook", "Nova", "Miso", "Scout", "Cricket", "Ember", "Echo", "Wren", "Sprite"];
const presets = {
  easy: { correct: 4, min: 4400, max: 8100 },
  medium: { correct: 7, min: 2800, max: 5900 },
  hard: { correct: 9, min: 1250, max: 3400 },
} satisfies Record<BotDifficulty, { correct: number; min: number; max: number }>;

export function botDeck(questions: PrivateRankedQuestion[], difficulty: BotDifficulty) {
  if (questions.length !== duelLength) throw Error("CPU matches need ten questions.");
  const profile = presets[difficulty];
  const order = Array.from({ length: duelLength }, (_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const correct = new Set(order.slice(0, profile.correct));
  return {
    questions,
    bot: {
      name: names[randomInt(names.length)],
      difficulty,
      moves: questions.map(({ answerIndex }, index) => ({
        delay: randomInt(profile.min, profile.max + 1),
        pick: correct.has(index) ? answerIndex : (answerIndex + randomInt(1, 4)) % 4,
      })),
    },
  };
}
