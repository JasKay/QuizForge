import type { MasteryProfile } from "./mastery";
import { everydayTopics } from "./everyday-topics";

const milestones = [
  { id: "first", title: "First Move", goal: "Answer 1 question", target: 1, metric: "answers", color: "mint", mark: "zap" },
  { id: "ten", title: "On a Roll", goal: "Answer 10 questions", target: 10, metric: "answers", color: "coral", mark: "flame" },
  { id: "explorer", title: "Explorer", goal: "Play 3 topics", target: 3, metric: "topics", color: "blue", mark: "compass" },
  { id: "hundred", title: "Bright Spark", goal: "Earn 100 XP", target: 100, metric: "xp", color: "violet", mark: "sparkles" },
  { id: "fifty", title: "Fifty Deep", goal: "Answer 50 questions", target: 50, metric: "answers", color: "mint", mark: "zap" },
  { id: "five-hundred", title: "Quiz Ace", goal: "Earn 500 XP", target: 500, metric: "xp", color: "gold", mark: "trophy" },
  { id: "century", title: "Century Club", goal: "Answer 100 questions", target: 100, metric: "answers", color: "coral", mark: "flame" },
  { id: "worldly", title: "All-Rounder", goal: "Play 6 topics", target: 6, metric: "topics", color: "blue", mark: "compass" },
  { id: "supernova", title: "Supernova", goal: "Earn 1,500 XP", target: 1500, metric: "xp", color: "violet", mark: "sparkles" },
  { id: "five-century", title: "500 Club", goal: "Answer 500 questions", target: 500, metric: "answers", color: "mint", mark: "zap" },
  { id: "spectrum", title: "Full Spectrum", goal: "Play all 9 Everyday topics", target: 9, metric: "everyday", color: "blue", mark: "compass" },
  { id: "comet", title: "Comet", goal: "Earn 4,000 XP", target: 4000, metric: "xp", color: "violet", mark: "sparkles" },
  { id: "thousand-club", title: "1,000 Club", goal: "Answer 1,000 questions", target: 1000, metric: "answers", color: "coral", mark: "flame" },
  { id: "legend", title: "Trivia Legend", goal: "Earn 10,000 XP", target: 10000, metric: "xp", color: "gold", mark: "trophy" },
  { id: "marathon", title: "Marathon", goal: "Answer 2,500 questions", target: 2500, metric: "answers", color: "gold", mark: "trophy" },
] as const;
const tiers = [
  { title: "Bronze", target: 5, color: "bronze" },
  { title: "Silver", target: 15, color: "silver" },
  { title: "Gold", target: 25, color: "gold" },
] as const;
type Topic = (typeof everydayTopics)[number];
export type Badge = {
  id: string; title: string; goal: string; value: number; target: number; earned: boolean;
  color: string; mark: (typeof milestones)[number]["mark"] | Topic["icon"]; subject?: string;
};

export function badgeCollection(profile: MasteryProfile) {
  const domains = new Map(profile.domains.map(domain => [domain.subject, domain]));
  const suggestedTopic = everydayTopics.find(topic => !domains.get(topic.subject)?.attempts);
  const values = {
    answers: profile.attempts, topics: profile.domains.filter(domain => domain.attempts > 0).length,
    xp: profile.xp, everyday: everydayTopics.filter(topic => (domains.get(topic.subject)?.attempts ?? 0) > 0).length,
  };
  const general: Badge[] = milestones.map(({ id, title, goal, target, color, mark, metric }) => {
    const value = Math.min(target, values[metric]);
    const subject = metric === "topics" || metric === "everyday" ? suggestedTopic?.subject : undefined;
    return { id, title, goal, value, target, earned: value >= target, color, mark, subject };
  });
  const topics = everydayTopics.map(topic => ({
    ...topic,
    medals: tiers.map(({ title, target, color }): Badge => {
      const value = Math.min(target, domains.get(topic.subject)?.explored ?? 0);
      return { id: topic.icon + "-" + title.toLowerCase(), title: topic.label + " · " + title,
        goal: "Answer " + target + " different questions", value, target, earned: value >= target,
        color, mark: topic.icon, subject: topic.subject };
    }),
  }));
  const all = [...general, ...topics.flatMap(topic => topic.medals)];
  const unlocked = all.filter(badge => badge.earned).length;
  const next = all.filter(badge => !badge.earned)
    .sort((a,b) => b.value / b.target - a.value / a.target)[0];
  return { general, topics, unlocked, total: all.length, next };
}
