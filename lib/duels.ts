import type { RankedQuestion } from "./leagues";
export const duelLength = 10;
export const botDifficulties = ["easy", "medium", "hard"] as const;
export type BotDifficulty = (typeof botDifficulties)[number];
export type DuelPlayer = { name: string; points: number; correct: number; locked: boolean; cpu?: BotDifficulty | null };
export type DuelState =
  | { state: "idle" | "searching"; now: number }
  | {
      state: "ready" | "question" | "reveal" | "finished";
      duel: string;
      now: number;
      player: DuelPlayer;
      opponent: DuelPlayer;
      index: number;
      remainingUntil: number | null;
      duration: number;
      question: RankedQuestion | null;
      selected: number | null;
      answer: number | null;
      earned: number | null;
      outcome: "win" | "loss" | "draw" | null;
      forfeited: boolean;
    };
