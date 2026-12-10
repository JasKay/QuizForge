"use client";
import Link from "next/link";
import { ArrowRight, Gamepad2, Swords, Target, Timer, Trophy, UsersRound, Zap, type LucideIcon } from "lucide-react";
import { AppFeature, AppOption, AppPageTitle } from "./compact-app-page";
import { useExperience } from "./buzzer-shell";
import { everydayRound, everydayTopics } from "@/lib/everyday-topics";
import { topicMarks } from "./round-art";

function PlayTile({ title, detail, href, icon: Icon, action, tone }: {
  title: string; detail: string; href: string; icon: LucideIcon; action: string; tone: "quick" | "versus";
}) {
  return <Link className="tc-play-tile" data-tone={tone} href={href} aria-label={action} aria-description={detail}>
    <span className="tc-play-tile-mark"><Icon size={21} strokeWidth={2} aria-hidden="true" /></span>
    <h2>{title}</h2>
    <p>{detail}</p>
    <ArrowRight className="tc-play-tile-arrow" size={17} aria-hidden="true" />
  </Link>;
}

export function PlayHome() {
  const experience = useExperience();
  const everyday = experience === "curiosity";
  return (
    <section className={`tc-compact-page${everyday ? " tc-casual-play" : ""}`} aria-label="Play options">
      <AppPageTitle title="Play" />
      {everyday ? <>
        <div className="tc-play-launches">
          <PlayTile title="Quick Play" detail="10 mixed questions" href="/practice?mode=quick&from=play" icon={Zap} action="Quick Play: Start round" tone="quick" />
          <PlayTile title="Challenge" detail="1-on-1 · 10 questions" href="/duel?find=1" icon={Swords} action="Challenge" tone="versus" />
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
          <AppOption title="Weekly Leagues" description="Play the daily round. Climb the ranks." href="/leagues?from=play" icon={Trophy} />
        </ul>
        <section className="tc-play-friends" aria-labelledby="tc-play-friends-title">
          <div><UsersRound size={19} aria-hidden="true" /><h2 id="tc-play-friends-title">Play with friends</h2></div>
          <div><Link href="/rooms?host=1">Create room</Link><Link href="/rooms">Join room</Link></div>
        </section>
      </> : <>
        <AppFeature title="Quick Play" description="10 mixed questions" icon={Gamepad2} tone="arcade" href="/practice?mode=quick&from=play" action="Start round" />
        <section className="tc-page-section" aria-labelledby="tc-more-play">
          <h2 id="tc-more-play">Competition formats</h2>
          <ul className="tc-page-options">
            <AppOption title="Face-Off Practice" description="Pick a category." href="/practice" icon={Target} />
            <AppOption title="Ultimate Challenge" description="10 questions · 60 seconds" href="/ultimate" icon={Timer} />
            <AppOption title="Start a match" description="Create a room and invite friends." href="/rooms?host=1" icon={Gamepad2} />
            <AppOption title="Join a match" description="Enter a code or paste an invite." href="/rooms" icon={UsersRound} />
          </ul>
        </section>
      </>}
    </section>
  );
}
