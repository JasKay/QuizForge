"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  CirclePlay,
  Compass,
  Flag,
  Gamepad2,
  Home,
  UsersRound,
  UserRound,
  Bell,
  Target,
} from "lucide-react";
import { isValidElement } from "react";
import { flattenScreens } from "./viewport-pages";

type Goal = "curiosity" | "competition" | "team" | "host";
type NavItem = { href: string; label: string; Icon: typeof Home };
const allowedGoals: Goal[] = ["curiosity", "competition", "team", "host"];

function savedGoal(): Goal | null {
  try {
    const saved = JSON.parse(localStorage.getItem("buzzer:onboarding:v1") || "null");
    return allowedGoals.includes(saved?.goal) ? saved.goal : null;
  } catch {
    return null;
  }
}

const navigation: Record<Goal, NavItem[]> = {
  curiosity: [
    { href: "/home", label: "Home", Icon: Home },
    { href: "/play", label: "Play", Icon: Gamepad2 },
    { href: "/rooms", label: "Challenge", Icon: UsersRound },
    { href: "/mastery", label: "Progress", Icon: ChartNoAxesCombined },
  ],
  competition: [
    { href: "/home", label: "Home", Icon: Home },
    { href: "/learn", label: "Learn", Icon: BookOpen },
    { href: "/practice", label: "Practice", Icon: Target },
    { href: "/mastery", label: "Mastery", Icon: ChartNoAxesCombined },
    { href: "/rooms", label: "Challenge", Icon: Flag },
  ],
  team: [
    { href: "/home", label: "Team home", Icon: Home },
    { href: "/teams", label: "My team", Icon: UsersRound },
    { href: "/rooms?host=1", label: "Host game", Icon: CirclePlay },
    { href: "/rooms", label: "Join game", Icon: Flag },
  ],
  host: [
    { href: "/home", label: "Home", Icon: Home },
    { href: "/play", label: "Play", Icon: Gamepad2 },
    { href: "/rooms", label: "Challenge", Icon: UsersRound },
    { href: "/mastery", label: "Progress", Icon: ChartNoAxesCombined },
  ],
};

export function TriviaClanLogo() {
  return (
    <span className="bz-logo tc-logo" aria-label="Trivia Clan">
      <Image src="/trivia-clan-mascot.svg" alt="" aria-hidden="true" width={38} height={38} priority />
      <span>Trivia Clan</span>
    </span>
  );
}

export function BuzzerShell({ children, name }: { children: React.ReactNode; name?: string }) {
  const path = usePathname();
  const [goal, setGoal] = useState<Goal>("curiosity");
  useEffect(() => {
    const local = savedGoal();
    if (local) setGoal(local);
    let active = true;
    fetch("/api/preferences", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (active && allowedGoals.includes(data?.goal)) setGoal(data.goal);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const all = flattenScreens(children),
    overlays = all.filter(
      (child) =>
        isValidElement<{
          screenOverlay?: boolean;
          "data-screen-overlay"?: boolean;
        }>(child) &&
        (child.props.screenOverlay || child.props["data-screen-overlay"]),
    ),
    content = all.filter((child) => !overlays.includes(child));

  const links = navigation[goal];
  const sectionName = goal === "competition" ? "Competition prep" : goal === "team" ? "Team space" : "Your space";
  function isCurrent(href: string) {
    const target = href.split("?")[0];
    if (path === target) return true;
    if (target === "/home" && path === "/") return true;
    if (target === "/practice" && (path.startsWith("/practice") || path.startsWith("/ultimate"))) return true;
    if (target === "/rooms" && path.startsWith("/rooms")) return true;
    if (target === "/play" && path === "/play") return true;
    return false;
  }
  return (
    <div className="buzzer-app" data-section={path} data-experience={goal}>
      <div className="bz-layout">
        <header className="bz-header">
          <Link href="/home" aria-label="Trivia Clan home">
            <TriviaClanLogo />
          </Link>
          <span className="bz-experience-label">{sectionName}</span>
          <div className="bz-header-actions">
            <button
              type="button"
              aria-label="Install Trivia Clan and notification settings"
              title="Install Trivia Clan and reminders"
              onClick={() => window.dispatchEvent(new Event("buzzer:open-install"))}
              className="bz-notification-button"
            >
              <Bell size={19} />
            </button>
            <Link href="/account" className="bz-avatar" aria-label="Your account">
              {name ? name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase() : <UserRound size={18} />}
            </Link>
          </div>
        </header>
        <nav className="bz-nav" aria-label={sectionName + " navigation"}>
          <span className="bz-nav-label">{sectionName}</span>
          {links.map(({ href, label, Icon }) => (
            <Link key={label} href={href} aria-current={isCurrent(href) ? "page" : undefined}>
              <Icon size={20} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <main className="bz-main">
          <div className="bz-content" key={path}>{content}</div>
        </main>
        {overlays}
      </div>
    </div>
  );
}
