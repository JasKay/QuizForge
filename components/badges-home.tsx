import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Compass, Flame, Lock, Sparkles, Trophy, Zap } from "lucide-react";
import type { MasteryProfile } from "@/lib/mastery";
import { badgeCollection, type Badge } from "@/lib/everyday-badges";
import { everydayRound } from "@/lib/everyday-topics";
import { AppFeature, AppPageTitle } from "./compact-app-page";
import { topicMarks } from "./round-art";

const marks = { ...topicMarks, zap: Zap, compass: Compass, flame: Flame, sparkles: Sparkles, trophy: Trophy };

function BadgeCard({ badge, short = false }: { badge: Badge; short?: boolean }) {
  const Mark = marks[badge.mark];
  return <li data-earned={badge.earned} data-color={badge.color}>
    <span className="tc-badge-medal">
      <Mark size={23} strokeWidth={2.15} aria-hidden="true" />
      <span className="tc-badge-state">{badge.earned ? <Check size={12} aria-hidden="true" /> : <Lock size={10} aria-hidden="true" />}</span>
    </span>
    <strong>{short ? badge.title.split(" · ").at(-1) : badge.title}</strong>
    <small>{badge.goal}</small>
    <span className="tc-badge-count">{badge.earned ? "Unlocked" : `${badge.value.toLocaleString()} / ${badge.target.toLocaleString()}`}</span>
  </li>;
}

export function BadgesHome({ profile, loading }: { profile: MasteryProfile | null; loading: boolean }) {
  const collection = profile ? badgeCollection(profile) : null;
  const next = collection?.next;
  return (
    <section className="tc-compact-page tc-badges" aria-label="Badges">
      <AppPageTitle title="Badges" />
      {!collection ? (
        <p role="status">{loading ? "Loading badges…" : "Badges couldn’t load. Refresh to try again."}</p>
      ) : <>
        <div className="tc-badge-score">
          <Trophy size={19} aria-hidden="true" />
          <strong>{collection.unlocked} / {collection.total} unlocked</strong>
        </div>
        {next ? <AppFeature title={`Next badge: ${next.title}`}
          description={`${next.goal} · ${next.value.toLocaleString()} / ${next.target.toLocaleString()}`}
          href={next.subject ? everydayRound(next.subject, "badges") : "/practice?mode=quick&from=badges"}
          action="Play a round" icon={marks[next.mark]} tone="spotlight" />
          : <AppFeature title="Collection complete" description="You unlocked every badge." href="/play" action="Keep playing" icon={Trophy} tone="spotlight" />}

        <section className="tc-badge-shelf" aria-labelledby="tc-badge-milestones">
          <div className="tc-badge-shelf-top"><h2 id="tc-badge-milestones">Milestones</h2><span>{collection.general.filter(b => b.earned).length} / {collection.general.length}</span></div>
          <ul className="tc-badge-grid" aria-label="Badge collection">
            {collection.general.slice(0,6).map(badge => <BadgeCard key={badge.id} badge={badge} />)}
          </ul>
          <details className="tc-badge-more">
            <summary>More milestones <ChevronDown size={16} aria-hidden="true" /></summary>
            <ul className="tc-badge-grid" aria-label="More milestones">
              {collection.general.slice(6).map(badge => <BadgeCard key={badge.id} badge={badge} />)}
            </ul>
          </details>
        </section>

        <section className="tc-badge-shelf" aria-labelledby="tc-badge-topics">
          <div className="tc-badge-shelf-top">
            <h2 id="tc-badge-topics">Topic badges</h2>
            <span>{collection.unlocked - collection.general.filter(b => b.earned).length} / {collection.total - collection.general.length}</span>
          </div>
          {collection.topics.map(topic => {
            const Mark = topicMarks[topic.icon];
            return <details className="tc-topic-badges" key={topic.subject} name="tc-badge-topic">
              <summary><span className="tc-topic-badge-icon" data-tone={topic.tone}><Mark size={17} aria-hidden="true" /></span>
                <strong>{topic.label}</strong><small>{topic.medals.filter(b => b.earned).length} / 3</small><ChevronDown size={15} aria-hidden="true" /></summary>
              <ul className="tc-badge-grid" aria-label={topic.label + " badges"}>
                {topic.medals.map(badge => <BadgeCard key={badge.id} badge={badge} short />)}
              </ul>
              <Link href={everydayRound(topic.subject, "badges")} className="tc-badge-topic-play">
                Play {topic.label}<ArrowRight size={15} aria-hidden="true" />
              </Link>
            </details>;
          })}
        </section>
      </>}
    </section>
  );
}
