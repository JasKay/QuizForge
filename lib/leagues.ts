export const leagueTiers = [
  { name: "Bronze", points: 0 },
  { name: "Silver", points: 800 },
  { name: "Gold", points: 1800 },
  { name: "Elite", points: 2800 },
] as const;

export const rankedQuestionCount = 5;
export const rankedPointsPerAnswer = 100;
export type LeagueTier = (typeof leagueTiers)[number]["name"];
export type LeagueStanding = { alias: string; rank: number; points: number; self: boolean };
export type RankedResult = { correct: number; points: number };
export type RankedQuestion = { prompt: string; subject: string; choices: string[] };
export type RankedRound = { day: string; questions: RankedQuestion[] };
export type LeagueSnapshot = {
  member: boolean;
  alias: string | null;
  tier: LeagueTier;
  points: number;
  rank: number | null;
  count: number;
  standings: LeagueStanding[];
  resetAt: string;
  today: RankedResult | null;
};

const DAY_MS = 86_400_000;
export function leagueClock(now = new Date()) {
  const utc = new Date(now.toISOString().slice(0, 10) + "T00:00:00.000Z");
  const week = new Date(utc.getTime() - ((utc.getUTCDay() + 6) % 7) * DAY_MS);
  return {
    day: utc.toISOString().slice(0, 10),
    monday: week.toISOString().slice(0, 10),
    resetAt: new Date(week.getTime() + 7 * DAY_MS).toISOString(),
  };
}

export function leagueTier(points: number) {
  return [...leagueTiers].reverse().find(tier => points >= tier.points) ?? leagueTiers[0];
}
