"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, Target, ChevronDown, Award, Zap, Gamepad2, Trophy } from "lucide-react";
import { useExperience } from "./buzzer-shell";
import { AppFeature, AppPageTitle } from "./compact-app-page";
import type { DomainMastery, MasteryProfile } from "@/lib/mastery";
const subjectUrl = (path: string, subject: string) =>
  `${path}${path.includes("?") ? "&" : "?"}subject=${encodeURIComponent(subject)}`;
export function MasteryNudge({
  profile,
  play = false,
}: {
  profile?: MasteryProfile | null;
  play?: boolean;
}) {
  if (!profile?.attempts) return null;
  const focus = profile.domains.find((d) => d.subject === profile.focus);
  if (!focus) return null;
  return (
    <Link
      className="ms-nudge"
      href={subjectUrl(
        play ? "/practice?mode=category" : "/learn",
        focus.subject,
      )}
    >
      <Target size={20} />
      <span>
        <strong>
          {play
            ? `Put ${focus.subject} to the test`
            : `Build your ${focus.subject} power`}
        </strong>
        <small>
          {focus.due
            ? `${focus.due} connections need another look`
            : "Your next area to grow"}{" "}
          · Level {focus.level}
        </small>
      </span>
      <ArrowUpRight size={18} />
    </Link>
  );
}
function TopicDetail({ domain }: { domain: DomainMastery }) {
  return (
    <div className="tc-topic-detail">
      {domain.attempts ? <>
        <dl className="tc-topic-stats">
          <div><dt>Level</dt><dd>{domain.level}</dd></div>
          <div><dt>Accuracy</dt><dd>{domain.accuracy}%</dd></div>
          <div><dt>To revisit</dt><dd>{domain.due}</dd></div>
        </dl>
        <svg className="tc-topic-trend" viewBox="0 0 300 36" role="img"
          aria-label={`${domain.subject} recall score over the past week: ${domain.history.join(", ")}`}>
          <path d="M4 31H296 M4 16H296" stroke="currentColor" opacity=".15" />
          <polyline points={domain.history.map((v, i) => `${4 + i * 292 / Math.max(1, domain.history.length - 1)},${31 - v * .26}`).join(" ")}
            fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="tc-topic-chart-labels"><span>7 days ago</span><span>Today · {domain.power}/100</span></div>
      </> : <p>You haven’t answered questions in this topic yet.</p>}
      <div className="tc-topic-actions">
        <Link href={subjectUrl("/practice?mode=category&from=progress", domain.subject)}>Practise {domain.subject}<ArrowRight size={15} aria-hidden="true" /></Link>
        <Link href={subjectUrl("/learn", domain.subject)}>Learn more<ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </div>
  );
}

export function MasteryHome({ profile }: { profile: MasteryProfile | null }) {
  const [sort, setSort] = useState("power");
  const experience = useExperience();
  const everyday = experience === "curiosity" || experience === "host";
  if (!profile) return (
    <section className="tc-compact-page" aria-label="Progress">
      <AppPageTitle title="Progress" />
      <p role="status">Loading your progress…</p>
    </section>
  );
  const domains = [...profile.domains].sort((a, b) => (
    sort === "focus" ? b.due - a.due || a.power - b.power : b.power - a.power || b.xp - a.xp
  ) || b.attempts - a.attempts);
  const level = Math.floor(Math.sqrt(profile.xp / 50)) + 1;
  const startXP = 50 * (level - 1) ** 2;
  const nextXP = 50 * level ** 2;
  const nextTopic = profile.domains.find((domain) => domain.subject === profile.focus);

  return (
    <section className="tc-compact-page" aria-label="Progress">
      <AppPageTitle title="Progress" />
      {everyday && <div className="tc-level-card">
        <div><strong>Level {level}</strong><span>{nextXP - profile.xp} XP to level {level + 1}</span></div>
        <progress aria-label="XP towards next level" max={nextXP - startXP} value={profile.xp - startXP} />
      </div>}
      <dl className="tc-progress-summary">
        <div><dt><Zap size={15} aria-hidden="true" />XP earned</dt><dd>{profile.xp.toLocaleString()}</dd></div>
        <div><dt><Gamepad2 size={15} aria-hidden="true" />Answers</dt><dd>{profile.attempts.toLocaleString()}</dd></div>
        <div><dt><Trophy size={15} aria-hidden="true" />Top topic</dt><dd>{profile.strongest || "Not yet"}</dd></div>
      </dl>
      {nextTopic ? (
        <AppFeature title={`Practise ${nextTopic.subject}`}
          tone={everyday ? "spotlight" : "quest"} icon={Target}
          description={nextTopic.due
            ? `${nextTopic.due} ${nextTopic.due === 1 ? "answer is" : "answers are"} ready to revisit in this topic.`
            : "Put your recall to the test."}
          href={subjectUrl("/practice?mode=category&from=progress", nextTopic.subject)} action="Practise" />
      ) : (
        <AppFeature title="Start with one round" description="5 questions to find your strengths." icon={Zap} tone="quest"
          href="/practice?mode=quick&from=progress" action="Quick Play" />
      )}
      {everyday && <Link className="tc-progress-badges" href="/badges">
        <Award size={17} aria-hidden="true" />View badges<ArrowRight size={15} aria-hidden="true" />
      </Link>}
      <section className="tc-page-section" aria-labelledby="tc-topics-title">
        <div className="tc-page-section-heading">
          <h2 id="tc-topics-title">By topic</h2>
          {profile.attempts > 0 && <label>
            <span className="sr-only">Sort topics</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="power">Strongest first</option>
              <option value="focus">Most to revisit</option>
            </select>
          </label>}
        </div>
        <div className="tc-topic-list">
          {domains.map((domain) => (
            <details key={domain.subject} name="tc-topic-progress">
              <summary>
                <span>{domain.subject}</span>
                <small>{domain.attempts ? `${domain.power}/100 recall` : "Not played yet"}</small>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <TopicDetail domain={domain} />
            </details>
          ))}
        </div>
      </section>
    </section>
  );
}
