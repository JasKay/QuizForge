import { Check, Compass, Flame, Lock, Sparkles, Trophy, Zap } from "lucide-react";
import type { MasteryProfile } from "@/lib/mastery";
import { AppFeature, AppPageTitle } from "./compact-app-page";

const badges = [
  { id: "first", title: "First Move", goal: "Answer 1 question", target: 1, metric: "answers", color: "mint", Icon: Zap },
  { id: "ten", title: "On a Roll", goal: "Answer 10 questions", target: 10, metric: "answers", color: "coral", Icon: Flame },
  { id: "explorer", title: "Explorer", goal: "Play 3 topics", target: 3, metric: "topics", color: "blue", Icon: Compass },
  { id: "hundred", title: "Bright Spark", goal: "Earn 100 XP", target: 100, metric: "xp", color: "violet", Icon: Sparkles },
  { id: "fifty", title: "Fifty Deep", goal: "Answer 50 questions", target: 50, metric: "answers", color: "mint", Icon: Zap },
  { id: "five-hundred", title: "Quiz Ace", goal: "Earn 500 XP", target: 500, metric: "xp", color: "gold", Icon: Trophy },
] as const;

export function BadgesHome({ profile, loading }: { profile: MasteryProfile | null; loading: boolean }) {
  const values = profile ? {
    answers: profile.attempts, topics: profile.domains.filter(domain => domain.attempts > 0).length, xp: profile.xp,
  } : null;
  const next = values && badges.filter(badge => values[badge.metric] < badge.target)
    .sort((a, b) => values[b.metric] / b.target - values[a.metric] / a.target)[0];
  return (
    <section className="tc-compact-page tc-badges" aria-label="Badges">
      <AppPageTitle title="Badges" />
      {!values ? (
        <p role="status">{loading ? "Loading badges…" : "Badges couldn’t load. Refresh to try again."}</p>
      ) : <>
        <div className="tc-badge-score">
          <Trophy size={19} aria-hidden="true" />
          <strong>{badges.filter(badge => values[badge.metric] >= badge.target).length} / {badges.length} unlocked</strong>
        </div>
        {next && <AppFeature title={`Next badge: ${next.title}`} description={`${next.goal} · ${values[next.metric]} / ${next.target}`}
          href="/practice?mode=quick&from=badges" action="Play a round" icon={next.Icon} tone="spotlight" />}
        <ul className="tc-badge-grid" aria-label="Badge collection">
          {badges.map(({ id, title, goal, target, metric, color, Icon }) => {
            const value = Math.min(target, values[metric]);
            const earned = value === target;
            return (
              <li key={id} data-earned={earned} data-color={color}>
                <span className="tc-badge-medal">
                  <Icon size={25} strokeWidth={2.15} aria-hidden="true" />
                  <span className="tc-badge-state">{earned ? <Check size={12} aria-hidden="true" /> : <Lock size={10} aria-hidden="true" />}</span>
                </span>
                <strong>{title}</strong>
                <small>{goal}</small>
                <span className="tc-badge-count">{earned ? "Unlocked" : `${value} / ${target}`}</span>
              </li>
            );
          })}
        </ul>
      </>}
    </section>
  );
}
