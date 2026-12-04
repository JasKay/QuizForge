"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flag,
  Gamepad2,
  Sparkles,
  UsersRound,
} from "lucide-react";

type Goal = "curiosity" | "competition" | "team" | "host";
type Preferences = { goal: Goal; focus: string[] };

const paths: Record<Goal, {
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  href: string;
  Icon: typeof Compass;
  next: { title: string; description: string; href: string; Icon: typeof Compass }[];
}> = {
  curiosity: {
    eyebrow: "A SPACE FOR CURIOSITY",
    title: "Follow what catches your eye.",
    description: "Explore a subject, make a connection, and come back to what you want to remember.",
    action: "Explore your first trail",
    href: "/learn",
    Icon: Compass,
    next: [
      { title: "See what you know", description: "A quick round across the question bank.", href: "/play", Icon: Gamepad2 },
      { title: "Watch your progress", description: "See what’s sticking and what’s next.", href: "/mastery", Icon: Sparkles },
    ],
  },
  competition: {
    eyebrow: "BUILT AROUND YOUR COMPETITION",
    title: "Make every practice round count.",
    description: "Build recall, connect topics, and give yourself a sharper edge for competition day.",
    action: "Start a practice round",
    href: "/practice",
    Icon: Flag,
    next: [
      { title: "Review what you’ve learned", description: "Bring key facts back to mind.", href: "/learn", Icon: BookOpen },
      { title: "Track your mastery", description: "See where your knowledge is growing.", href: "/mastery", Icon: Sparkles },
    ],
  },
  team: {
    eyebrow: "PRACTICE THAT MOVES WITH YOUR TEAM",
    title: "Keep getting better between meetings.",
    description: "Bring your people together, set a rhythm, and make every session build on the last.",
    action: "Open your team space",
    href: "/teams",
    Icon: UsersRound,
    next: [
      { title: "Warm up solo", description: "Use a quick round before your next session.", href: "/play", Icon: Gamepad2 },
      { title: "Explore a topic", description: "Build knowledge your team can use.", href: "/learn", Icon: BookOpen },
    ],
  },
  host: {
    eyebrow: "GAMES FOR YOUR GROUP",
    title: "Bring people together around a good question.",
    description: "Set up a trivia round for friends, colleagues, or the whole room.",
    action: "Set up a game",
    href: "/play",
    Icon: Gamepad2,
    next: [
      { title: "Build a team", description: "Keep the fun going beyond one game.", href: "/teams", Icon: UsersRound },
      { title: "Find your next question", description: "Browse topics and follow a trail.", href: "/learn", Icon: Compass },
    ],
  },
};

function loadLocalPreferences(): Preferences | null {
  try {
    const saved = JSON.parse(localStorage.getItem("buzzer:onboarding:v1") || "null");
    if (["curiosity", "competition", "team", "host"].includes(saved?.goal))
      return { goal: saved.goal, focus: Array.isArray(saved.topics) ? saved.topics : [] };
  } catch {}
  return null;
}

export function BuzzerHome({ name }: { name?: string }) {
  const [preferences, setPreferences] = useState<Preferences>({ goal: "curiosity", focus: [] });

  useEffect(() => {
    let active = true;
    const local = loadLocalPreferences();
    if (local) setPreferences(local);
    fetch("/api/preferences", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw Error("Preferences unavailable");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        if (["curiosity", "competition", "team", "host"].includes(data.goal))
          setPreferences({ goal: data.goal, focus: Array.isArray(data.focus) ? data.focus : [] });
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const page = paths[preferences.goal];
  const HeroIcon = page.Icon;
  const firstName = name?.trim().split(/\s+/)[0];
  const mainHref = preferences.goal === "curiosity" && preferences.focus[0]
    ? `/learn?subject=${encodeURIComponent(preferences.focus[0])}`
    : page.href;

  return (
    <main className={`bz-personal-home bz-personal-home-${preferences.goal}`}>
      <header className="bz-personal-heading">
        <div>
          <p className="bz-eyebrow">{page.eyebrow}</p>
          <h1>{firstName ? `Good to have you here, ${firstName}.` : "Welcome to your Buzzer space."}</h1>
        </div>
        <span className="bz-personal-mark" aria-hidden="true"><HeroIcon size={21} /></span>
      </header>

      <section className="bz-personal-hero">
        <div className="bz-personal-hero-copy">
          <span className="bz-personal-label">YOUR NEXT STEP</span>
          <h2>{page.title}</h2>
          <p>{page.description}</p>
          <Link href={mainHref} className="bz-personal-primary">
            {page.action}<ArrowRight size={17} />
          </Link>
        </div>
        <aside className="bz-personal-focus" aria-label="Your starting interests">
          <span className="bz-personal-label">YOUR STARTING POINT</span>
          <strong>{preferences.goal === "curiosity" ? "A subject to explore" : preferences.goal === "competition" ? "Your competition path" : preferences.goal === "team" ? "Your team practice" : "Your group game"}</strong>
          <div className="bz-personal-focus-list">
            {preferences.focus.length ? preferences.focus.map((item) => (
              <span key={item}>{item}</span>
            )) : <span>Choose a focus whenever you’re ready</span>}
          </div>
          <Link href="/onboarding" className="bz-personal-edit">Change your path <ArrowRight size={14} /></Link>
        </aside>
      </section>

      <section className="bz-personal-next" aria-labelledby="bz-personal-next-title">
        <div className="bz-personal-section-heading">
          <div>
            <p className="bz-eyebrow">A FEW GOOD NEXT STEPS</p>
            <h2 id="bz-personal-next-title">Keep it moving.</h2>
          </div>
        </div>
        <div className="bz-personal-next-grid">
          {page.next.map(({ title, description, href, Icon }) => (
            <Link href={href} className="bz-personal-next-card" key={title}>
              <span className="bz-personal-next-icon"><Icon size={18} /></span>
              <span className="bz-personal-next-copy"><strong>{title}</strong><small>{description}</small></span>
              <ArrowRight size={17} className="bz-personal-next-arrow" />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
