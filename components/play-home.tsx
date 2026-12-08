"use client";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Gamepad2, Sparkles, Swords, Target, Timer, Trophy, UsersRound, Zap } from "lucide-react";
import { AppFeature, AppOption, AppPageTitle } from "./compact-app-page";
import { useExperience } from "./buzzer-shell";
import { everydayRound, everydayTopics } from "@/lib/everyday-topics";

import { topicMarks } from "./round-art";

export function PlayHome() {
  const router = useRouter();
  const format = useSearchParams().get("with") === "friends" ? "team" : "solo";
  const setFormat = (next: "solo" | "team") => {
    if (next !== format) router.replace(next === "team" ? "/play?with=friends" : "/play", { scroll: false });
  };
  const experience = useExperience();
  const everyday = experience === "curiosity";
  return (
    <section className={`tc-compact-page${everyday ? " tc-casual-play" : ""}`} aria-label="Play options">
      <AppPageTitle title="Play" />
      <div className="tc-page-switch" role="group" aria-label="How to play">
        <button type="button" aria-pressed={format === "solo"} onClick={() => setFormat("solo")}><Zap size={15} aria-hidden="true" />Solo</button>
        <button type="button" aria-pressed={format === "team"} onClick={() => setFormat("team")}><Swords size={15} aria-hidden="true" />With others</button>
      </div>
      {format === "team" ? (
        everyday ? <div className="tc-friends-grid">
          <AppFeature title="Challenge" description="Find a player for a 10-question duel."
            href="/duel?find=1" icon={Swords} tone="spotlight" action="Challenge" />
          <AppFeature title="Challenge a friend" description="5 questions. Buzz first to answer."
            href="/rooms?host=1" icon={UsersRound} tone="quest" action="Create room" />
          <AppFeature title="Have an invite?" description="Use a room link or a code."
            href="/rooms" icon={UsersRound} tone="quest" action="Join room" />
        </div> : <ul className="tc-page-options">
          <AppOption title="Start a match" description="Create a room and invite friends." href="/rooms?host=1" icon={Gamepad2} />
          <AppOption title="Join a match" description="Enter a code or paste an invite." href="/rooms" icon={UsersRound} />
        </ul>
      ) : everyday ? (
        <>
          <div className="tc-mix-card">
            <div><h2>Quick Play</h2><p>5 questions. A bit of everything.</p></div>
            <div className="tc-mix-decoration" aria-hidden="true"><Sparkles size={30} strokeWidth={1.6}/><Zap size={52} strokeWidth={1.9}/></div>
            <Link href="/practice?mode=quick&from=play" className="tc-page-action">Start round <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <section className="tc-pick-topic" id="topics" aria-labelledby="tc-topic-heading">
            <h2 id="tc-topic-heading">Pick a topic</h2>
            <ul className="tc-topic-deck">
              {everydayTopics.map(({ subject, label, icon, tone }) => {
                const Mark = topicMarks[icon];
                return <li key={subject} data-tone={tone}>
                  <Link href={everydayRound(subject, "play")}><Mark size={25} strokeWidth={2.15} aria-hidden="true" /><span>{label}</span></Link>
                </li>;
              })}
            </ul>
          </section>
          <ul className="tc-page-options tc-casual-league">
            <AppOption title="Weekly Leagues" description="Play the daily round. Climb the ranks." href="/leagues" icon={Trophy} />
          </ul>
        </>
      ) : (
        <>
          <AppFeature title="Quick Play" description="5 mixed questions" icon={Gamepad2} tone="arcade" href="/practice?mode=quick&from=play" action="Start round" />
          <section className="tc-page-section" aria-labelledby="tc-more-play">
            <h2 id="tc-more-play">Competition formats</h2>
            <ul className="tc-page-options">
              <AppOption title="Face-Off Practice" description="Pick a category." href="/practice" icon={Target} />
              <AppOption title="Ultimate Challenge" description="10 questions · 60 seconds" href="/ultimate" icon={Timer} />
            </ul>
          </section>
        </>
      )}
    </section>
  );
}
