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
type HomePath = {
  eyebrow: string;
  title: string;
  description: string;
  action: string;
  href: string;
  Icon: typeof Compass;
  next: { title: string; description: string; href: string; Icon: typeof Compass }[];
};

const paths: Record<Goal, HomePath> = {
  curiosity: {
    eyebrow: "EVERYDAY PLAY",
    title: "Play a quick round. Learn something. Do it again.",
    description:
      "Jump into a fast challenge, take on friends, and keep a little proof of what you know as your Trivia Clan story grows.",
    action: "Play a quick round",
    href: "/ultimate",
    Icon: Gamepad2,
    next: [
      {
        title: "Bring a friend into the game",
        description: "Start a room and invite people to play together.",
        href: "/rooms?host=1",
        Icon: UsersRound,
      },
      {
        title: "Find a new favourite subject",
        description: "Explore a topic and collect more connections.",
        href: "/learn",
        Icon: BookOpen,
      },
      {
        title: "See your progress",
        description: "Follow your growing knowledge and XP.",
        href: "/mastery",
        Icon: Sparkles,
      },
    ],
  },
  competition: {
    eyebrow: "COMPETITION ENTHUSIAST",
    title: "Make every practice round count.",
    description:
      "Build deep recall, master categories and put extra time into the areas where you want to get sharper.",
    action: "Start a practice round",
    href: "/practice",
    Icon: Flag,
    next: [
      {
        title: "Find your next area to improve",
        description: "See category strengths and where more practice can help.",
        href: "/mastery",
        Icon: Sparkles,
      },
      {
        title: "Study between rounds",
        description: "Connect facts and revisit what you have learned.",
        href: "/learn",
        Icon: BookOpen,
      },
      {
        title: "Test yourself with others",
        description: "Bring your knowledge into a live room.",
        href: "/rooms?host=1",
        Icon: UsersRound,
      },
    ],
  },
  team: {
    eyebrow: "TEAMS",
    title: "Make room for better team moments.",
    description:
      "Bring colleagues or your institution together around shared practice, friendly competition and progress everyone can contribute to.",
    action: "Open your team space",
    href: "/teams",
    Icon: UsersRound,
    next: [
      {
        title: "Start a team challenge",
        description: "Set up a shared practice session for your people.",
        href: "/teams",
        Icon: Flag,
      },
      {
        title: "Warm up with a quick round",
        description: "Get everyone into the trivia spirit.",
        href: "/play",
        Icon: Gamepad2,
      },
      {
        title: "Grow knowledge together",
        description: "Choose a topic your team can explore.",
        href: "/learn",
        Icon: BookOpen,
      },
    ],
  },
  // Older accounts may still have chosen the previous group-game option.
  host: {
    eyebrow: "EVERYDAY PLAY",
    title: "Bring people together around a good question.",
    description:
      "Start a quick game for friends or colleagues, then keep the fun going with another round.",
    action: "Set up a game",
    href: "/rooms?host=1",
    Icon: Gamepad2,
    next: [
      {
        title: "Play a quick solo round",
        description: "Jump into a fast trivia challenge.",
        href: "/ultimate",
        Icon: Flag,
      },
      {
        title: "Explore a topic",
        description: "Find something new to learn.",
        href: "/learn",
        Icon: Compass,
      },
      {
        title: "Build your progress",
        description: "See what is sticking as you play.",
        href: "/mastery",
        Icon: Sparkles,
      },
    ],
  },
};

function loadLocalPreferences(): Preferences | null {
  try {
    const saved = JSON.parse(
      localStorage.getItem("buzzer:onboarding:v1") || "null",
    );
    if (["curiosity", "competition", "team", "host"].includes(saved?.goal))
      return {
        goal: saved.goal,
        focus: Array.isArray(saved.topics) ? saved.topics : [],
      };
  } catch {}
  return null;
}

export function BuzzerHome({ name }: { name?: string }) {
  const [preferences, setPreferences] = useState<Preferences>({
    goal: "curiosity",
    focus: [],
  });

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
          setPreferences({
            goal: data.goal,
            focus: Array.isArray(data.focus) ? data.focus : [],
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const page = paths[preferences.goal];
  const HeroIcon = page.Icon;
  const firstName = name?.trim().split(/\s+/)[0];
  const mainHref =
    preferences.goal === "curiosity" && preferences.focus[0]
      ? `/learn?subject=${encodeURIComponent(preferences.focus[0])}`
      : page.href;
  const startingPoint =
    preferences.goal === "competition"
      ? "Your competition path"
      : preferences.goal === "team"
        ? "Your team experience"
        : preferences.goal === "host"
          ? "Your group game"
          : "Your kind of trivia";

  return (
    <main className={`bz-personal-home bz-personal-home-${preferences.goal}`}>
      <header className="bz-personal-heading">
        <div>
          <p className="bz-eyebrow">{page.eyebrow}</p>
          <h1>
            {firstName
              ? `Good to have you here, ${firstName}.`
              : "Welcome to Trivia Clan."}
          </h1>
        </div>
        <span className="bz-personal-mark" aria-hidden="true">
          <HeroIcon size={21} />
        </span>
      </header>

      <section className="bz-personal-hero">
        <div className="bz-personal-hero-copy">
          <span className="bz-personal-label">YOUR NEXT STEP</span>
          <h2>{page.title}</h2>
          <p>{page.description}</p>
          <Link href={mainHref} className="bz-personal-primary">
            {page.action}
            <ArrowRight size={17} />
          </Link>
        </div>
        <aside className="bz-personal-focus" aria-label="Your starting interests">
          <span className="bz-personal-label">YOUR STARTING POINT</span>
          <strong>{startingPoint}</strong>
          <div className="bz-personal-focus-list">
            {preferences.focus.length ? (
              preferences.focus.map((item) => <span key={item}>{item}</span>)
            ) : (
              <span>Choose a focus whenever you’re ready</span>
            )}
          </div>
          <Link href="/onboarding" className="bz-personal-edit">
            Change your path <ArrowRight size={14} />
          </Link>
        </aside>
      </section>

      <section
        className="bz-personal-next"
        aria-labelledby="bz-personal-next-title"
      >
        <div className="bz-personal-section-heading">
          <div>
            <p className="bz-eyebrow">MADE FOR YOUR KIND OF PLAY</p>
            <h2 id="bz-personal-next-title">Keep it moving.</h2>
          </div>
        </div>
        <div className="bz-personal-next-grid">
          {page.next.map(({ title, description, href, Icon }) => (
            <Link
              href={href}
              className="bz-personal-next-card"
              key={title}
            >
              <span className="bz-personal-next-icon">
                <Icon size={18} />
              </span>
              <span className="bz-personal-next-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ArrowRight
                size={17}
                className="bz-personal-next-arrow"
              />
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
