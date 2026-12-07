"use client";
import { useState } from "react";
import { Gamepad2, Target, Timer, UsersRound } from "lucide-react";
import { AppFeature, AppOption, AppPageTitle } from "./compact-app-page";

export function PlayHome() {
  const [format, setFormat] = useState<"solo" | "team">("solo");
  return (
    <section className="tc-compact-page" aria-label="Play options">
      <AppPageTitle title="Play" description="Pick a round and get straight to the questions." />
      <div className="tc-page-switch" role="group" aria-label="How to play">
        <button type="button" aria-pressed={format === "solo"} onClick={() => setFormat("solo")}>Solo</button>
        <button type="button" aria-pressed={format === "team"} onClick={() => setFormat("team")}>With others</button>
      </div>
      {format === "solo" ? <>
        <AppFeature title="Quick Play" description="Five mixed questions. No setup." href="/practice?mode=quick&from=play" action="Start round" />
        <section className="tc-page-section" aria-labelledby="tc-more-play">
          <h2 id="tc-more-play">More ways to play</h2>
          <ul className="tc-page-options">
            <AppOption title="Face-Off Practice" description="Choose a category and practise quick recall." href="/practice" icon={Target} />
            <AppOption title="Ultimate Challenge" description="Ten themed questions in 60 seconds." href="/ultimate" icon={Timer} />
          </ul>
        </section>
      </> : (
        <ul className="tc-page-options">
          <AppOption title="Start a match" description="Create a room, then send friends the invite." href="/rooms?host=1" icon={Gamepad2} />
          <AppOption title="Join a match" description="Enter a room code or paste an invite link." href="/rooms" icon={UsersRound} />
        </ul>
      )}
    </section>
  );
}
