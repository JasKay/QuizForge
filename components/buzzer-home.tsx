"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CirclePlay,
  Flag,
  Gamepad2,
  Sparkles,
  Target,
  Trophy,
  Timer,
  UsersRound,
} from "lucide-react";
import { everydayRound, everydayTopics } from "@/lib/everyday-topics";
import { badgeCollection } from "@/lib/everyday-badges";
import type { LeagueSnapshot } from "@/lib/leagues";
import type { MasteryProfile } from "@/lib/mastery";

type Goal = "curiosity" | "competition" | "team" | "host";
type Preferences = { goal: Goal; focus: string[] };
type TeamSnapshot = {
  team: {
    id: string;
    name: string;
    school: string | null;
    room_code: string | null;
    weekly?: { answers: number; goal: number };
    stats?: { xp: number; learned: number; active: number };
    members: { id: string; name: string }[];
  } | null;
  challenges?: { id: string; status: string }[];
};

const goals = ["curiosity", "competition", "team", "host"];
const defaultTopics = ["History", "Science", "Geography", "Literature"];

function localPreferences(): Preferences | null {
  try {
    const value = JSON.parse(localStorage.getItem("buzzer:onboarding:v1") || "null");
    if (goals.includes(value?.goal))
      return {
        goal: value.goal,
        focus: Array.isArray(value.topics) ? value.topics.filter((item: unknown) => typeof item === "string") : [],
      };
  } catch {}
  return null;
}

function SectionTitle({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: { label: string; href: string } }) {
  return (
    <div className="bh-section-heading">
      <div>
        {eyebrow && <p className="bh-eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {action && <Link href={action.href}>{action.label}<ArrowRight size={15} /></Link>}
    </div>
  );
}

export function BuzzerHome({ name }: { name?: string }) {
  const [preferences, setPreferences] = useState<Preferences>({ goal: "curiosity", focus: [] });
  const [mastery, setMastery] = useState<MasteryProfile | null>(null);
  const [teams, setTeams] = useState<TeamSnapshot | null>(null);
  const [league, setLeague] = useState<LeagueSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const local = localPreferences();
    if (local) setPreferences(local);

    fetch("/api/preferences", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (active && data && goals.includes(data.goal))
          setPreferences({
            goal: data.goal,
            focus: Array.isArray(data.focus) ? data.focus : [],
          });
      })
      .catch(() => {});

    fetch("/api/mastery", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data) setMastery(data as MasteryProfile); })
      .catch(() => {});

    fetch("/api/teams", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data) setTeams(data as TeamSnapshot); })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (preferences.goal !== "curiosity" && preferences.goal !== "host") return;
    const controller = new AbortController();
    fetch("/api/leagues", { cache: "no-store", signal: controller.signal })
      .then(async response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted && data) setLeague(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [preferences.goal]);

  const firstName = name?.trim().split(/\s+/)[0];
  const greeting = firstName ? "Good to have you here, " + firstName + "." : "Welcome to Trivia Clan.";
  const selectedTopics = preferences.focus.length ? preferences.focus : defaultTopics;
  const xp = mastery?.xp || 0;
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  const focusDomain = mastery?.domains.find((domain) => domain.subject === mastery.focus);
  const team = teams?.team;

  if (preferences.goal === "competition") {
    const practiceTopic = focusDomain?.subject || selectedTopics[0] || "Science";
    const due = mastery?.domains.reduce((total, domain) => total + domain.due, 0) || 0;
    const activeDomains = (mastery?.domains || []).filter((domain) => domain.attempts > 0).slice(0, 4);
    return (
      <main className="bz-segment-home bz-segment-competition">
        <header className="bh-heading">
          <div><p className="bh-eyebrow">COMPETITION PREP</p><h1>{greeting}</h1><p>Build recall, understand the ideas and prepare for the next round.</p></div>
          <span className="bh-heading-mark"><Target size={22} /></span>
        </header>
        <section className="bh-competition-hero">
          <div className="bh-hero-copy">
            <span className="bh-eyebrow">YOUR NEXT STUDY SESSION</span>
            <h2>{due ? "Bring back what needs another look." : "Build your " + practiceTopic + " knowledge."}</h2>
            <p>{due ? due + " questions are ready for review. Revisit the idea, not just the answer." : "A focused session with connected concepts and useful explanations."}</p>
            <Link className="bh-button bh-button-dark" href={due ? "/mastery" : "/learn"}>
              {due ? "Review your progress" : "Continue learning"}<ArrowRight size={17} />
            </Link>
          </div>
          <div className="bh-session-card">
            <BookOpen size={20} />
            <strong>{practiceTopic}</strong>
            <span>{focusDomain ? "Your current focus" : "A good place to begin"}</span>
            <Link href={"/practice?mode=category&from=home&subject=" + encodeURIComponent(practiceTopic)}>Practise this category<ArrowRight size={14} /></Link>
          </div>
        </section>
        <div className="bh-stat-strip">
          <div><span>XP earned</span><strong>{xp.toLocaleString()}</strong></div>
          <div><span>Current level</span><strong>{level}</strong></div>
          <div><span>Questions reviewed</span><strong>{mastery?.attempts || 0}</strong></div>
        </div>
        <SectionTitle eyebrow="MAKE YOUR NEXT SESSION COUNT" title="Choose how to practise" />
        <div className="bh-action-grid">
          <Link className="bh-action-card" href="/learn"><span><BookOpen size={19} /></span><strong>Learn a topic</strong><small>Follow a guided trail and connect related ideas.</small><ArrowRight size={16} /></Link>
          <Link className="bh-action-card" href="/practice"><span><CirclePlay size={19} /></span><strong>Competition practice</strong><small>Use question rounds to sharpen recall by category.</small><ArrowRight size={16} /></Link>
          <Link className="bh-action-card" href="/ultimate"><span><Timer size={19} /></span><strong>Ultimate Challenge</strong><small>10 questions · 60 seconds</small><ArrowRight size={16} /></Link>
          <Link className="bh-action-card" href="/rooms?host=1"><span><UsersRound size={19} /></span><strong>Challenge a player</strong><small>Bring your knowledge into a live room.</small><ArrowRight size={16} /></Link>
        </div>
        {activeDomains.length > 0 && (
          <>
            <SectionTitle eyebrow="YOUR CATEGORY MASTERY" title="Keep building these strengths" action={{ label: "See all", href: "/mastery" }} />
            <div className="bh-domain-list">
              {activeDomains.map((domain) => (
                <Link href={"/practice?mode=category&from=home&subject=" + encodeURIComponent(domain.subject)} className="bh-domain-row" key={domain.subject}>
                  <span><strong>{domain.subject}</strong><small>Level {domain.level} · {domain.attempts} answers</small></span>
                  <span className="bh-meter"><i style={{ width: domain.power + "%" }} /></span>
                  <b>{domain.power}</b>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    );
  }

  if (preferences.goal === "team") {
    const weekly = team?.weekly || { answers: 0, goal: 50 };
    const progress = Math.min(100, Math.round((weekly.answers / Math.max(1, weekly.goal)) * 100));
    return (
      <main className="bz-segment-home bz-segment-teams">
        <header className="bh-heading">
          <div><p className="bh-eyebrow">TEAMS · SHARED SPACE</p><h1>{team?.name || greeting}</h1><p>{team?.school || "Bring your organisation together around a good question."}</p></div>
          <span className="bh-heading-mark"><UsersRound size={22} /></span>
        </header>
        {team ? (
          <>
            <section className="bh-team-hero">
              <div><span className="bh-eyebrow">YOUR TEAM’S TRIVIA SPACE</span><h2>Make the next team moment count.</h2><p>{team.members.length} {team.members.length === 1 ? "teammate" : "teammates"} · {team.stats?.active || 0} active this week</p></div>
              <Link className="bh-button bh-button-dark" href="/teams">Open team space<ArrowRight size={17} /></Link>
            </section>
            <section className="bh-team-goal">
              <div><span className="bh-eyebrow">THIS WEEK, TOGETHER</span><h2>{weekly.answers} / {weekly.goal} team answers</h2><p>Everyone’s practice contributes to the shared goal.</p></div>
              <div className="bh-team-goal-progress"><div><i style={{ width: progress + "%" }} /></div><strong>{progress}%</strong></div>
            </section>
            {team.room_code && <Link className="bh-live-event" href={"/rooms?code=" + encodeURIComponent(team.room_code)}><span className="bh-live-dot" /><span><strong>Your team room is open</strong><small>Join the current practice session</small></span><ArrowRight size={17} /></Link>}
          </>
        ) : (
          <section className="bh-team-empty">
            <span className="bh-heading-mark"><UsersRound size={22} /></span>
            <span className="bh-eyebrow">START WITH YOUR PEOPLE</span>
            <h2>Your organisation’s trivia space starts here.</h2>
            <p>Create a team or join with an invite code. Once you’re in, your team gets shared practice, team goals and live rooms.</p>
            <Link className="bh-button bh-button-dark" href="/teams">Create or join a team<ArrowRight size={17} /></Link>
          </section>
        )}
        <SectionTitle eyebrow="WAYS TO PLAY TOGETHER" title="Pick a team activity" />
        <div className="bh-action-grid bh-team-actions">
          <Link className="bh-action-card" href="/rooms?host=1"><span><CirclePlay size={19} /></span><strong>Host a live game</strong><small>Choose a Trivia Clan room format and invite your team.</small><ArrowRight size={16} /></Link>
          <Link className="bh-action-card" href="/rooms"><span><UsersRound size={19} /></span><strong>Join a room</strong><small>Enter a room code from the shared screen or invite.</small><ArrowRight size={16} /></Link>
          <Link className="bh-action-card" href="/teams"><span><Flag size={19} /></span><strong>Team challenge</strong><small>See match invitations, teammates and shared progress.</small><ArrowRight size={16} /></Link>
        </div>
        <p className="bh-team-note">On a projector? Start a room, then open its presentation screen from the host controls.</p>
      </main>
    );
  }

  const badgeProgress = mastery ? badgeCollection(mastery) : null;
  const nextBadge = badgeProgress?.next;
  const suggested = everydayTopics.find(topic => topic.subject === (mastery?.focus || preferences.focus[0]));

  return (
    <div className="bz-segment-home bz-segment-everyday">
      <header className="bh-heading">
        <div>
          <p className="bh-eyebrow">Everyday Play</p>
          <h1>{firstName ? "Hi, " + firstName + "." : "Everyday Play"}</h1>
        </div>
      </header>

      <section className="bh-everyday-hero" aria-label="Quick play">
        <div className="bh-hero-copy">
          <p className="bh-eyebrow">Quick play</p>
          <h2><span className="bh-quick-title-desktop">Quick Play</span><span className="bh-quick-title-wide">Five questions. A fresh challenge.</span><span className="bh-quick-title-phone">Five questions</span></h2>
          <p><span className="bh-quick-title-desktop">Five questions per round.</span><span className="bh-quick-title-wide">Play a quick round and see what you know.</span></p>
          <Link className="bh-button bh-button-lime" href="/practice?mode=quick&from=home">
            Play a quick round <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <div className="bh-hero-mark" aria-hidden="true"><Gamepad2 size={42} strokeWidth={1.4} /></div>
      </section>

      <section className="bh-your-game" aria-labelledby="bh-your-game-title">
        <h2 id="bh-your-game-title">Your game</h2>
        <Link href="/badges" className="bh-game-row">
          <span className="bh-game-mark" data-tone="badge"><Award size={18} aria-hidden="true" /></span>
          <span><strong>{nextBadge ? `Next badge: ${nextBadge.title}` : "Badge collection"}</strong>
            <small>{nextBadge ? `${nextBadge.value.toLocaleString()} / ${nextBadge.target.toLocaleString()} · ${nextBadge.goal}`
              : badgeProgress ? `${badgeProgress.unlocked} / ${badgeProgress.total} unlocked` : "See what you can unlock"}</small>
          </span><ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link href="/leagues?from=home" className="bh-game-row" aria-label="Weekly leagues">
          <span className="bh-game-mark" data-tone="league"><Trophy size={18} aria-hidden="true" /></span>
          <span><strong>{league?.member ? `${league.tier} League` : "Weekly leagues"}</strong>
            <small>{league?.member ? league.rank ? `#${league.rank} in your league · ${league.points.toLocaleString()} pts` : "Play today’s round to rank"
              : "A new ranked round every day"}</small>
          </span><ArrowRight size={15} aria-hidden="true" />
        </Link>
        {suggested && <Link className="bh-game-row" href={everydayRound(suggested.subject, "home")}>
          <span className="bh-game-mark" data-tone="topic"><Target size={18} aria-hidden="true" /></span>
          <span><strong>{suggested.label}</strong><small>{mastery?.focus ? "A topic to revisit" : "From your interests"}</small></span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>}
        <Link href="/play" className="bh-all-games">Explore Play <ArrowRight size={15} aria-hidden="true" /></Link>
      </section>
    </div>
  );
}
