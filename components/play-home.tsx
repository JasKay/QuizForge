"use client";
import { useState } from "react";
import { Gamepad2, Swords, Target, Timer, Trophy, UsersRound, Zap } from "lucide-react";
import { AppFeature, AppOption, AppPageTitle } from "./compact-app-page";

export function PlayHome() {
  const [format, setFormat] = useState<"solo" | "team">("solo");
  return (
    <section className="tc-compact-page" aria-label="Play options">
      <AppPageTitle title="Play" />
      <div className="tc-page-switch" role="group" aria-label="How to play">
        <button type="button" aria-pressed={format === "solo"} onClick={() => setFormat("solo")}><Zap size={15} aria-hidden="true" />Solo</button>
        <button type="button" aria-pressed={format === "team"} onClick={() => setFormat("team")}><Swords size={15} aria-hidden="true" />With others</button>
      </div>
      {format === "solo" ? <>
        <AppFeature title="Quick Play" description="5 mixed questions" icon={Gamepad2} tone="arcade" href="/practice?mode=quick&from=play" action="Start round" />
        <section className="tc-page-section" aria-labelledby="tc-more-play">
          <h2 id="tc-more-play">More ways to play</h2>
          <ul className="tc-page-options">
            <AppOption title="Weekly Leagues" description="Play the daily round and climb the ranks." href="/leagues" icon={Trophy} />
            <AppOption title="Face-Off Practice" description="Pick a category." href="/practice" icon={Target} />
            <AppOption title="Ultimate Challenge" description="10 questions · 60 seconds" href="/ultimate" icon={Timer} />
          </ul>
        </section>
      </> : (
        <ul className="tc-page-options">
          <AppOption title="Start a match" description="Create a room and invite friends." href="/rooms?host=1" icon={Gamepad2} />
          <AppOption title="Join a match" description="Enter a code or paste an invite." href="/rooms" icon={UsersRound} />
        </ul>
      )}
    </section>
  );
}
