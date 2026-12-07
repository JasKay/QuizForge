"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  PanelLeft,
  PanelLeftClose,
  CirclePlay,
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
    { href: "/play", label: "Game formats", Icon: CirclePlay },
    { href: "/rooms", label: "Live rooms", Icon: Flag },
  ],
  host: [
    { href: "/home", label: "Home", Icon: Home },
    { href: "/play", label: "Play", Icon: Gamepad2 },
    { href: "/rooms", label: "Challenge", Icon: UsersRound },
    { href: "/mastery", label: "Progress", Icon: ChartNoAxesCombined },
  ],
};

export function TriviaClanLogo({ compact = false }: { compact?: boolean } = {}) {
  return (
    <span className={compact ? "bz-logo tc-logo tc-logo-compact" : "bz-logo tc-logo"} aria-label="Trivia Clan">
      <Image src="/trivia-clan-mascot.svg" alt="" aria-hidden="true" width={compact ? 26 : 38} height={compact ? 26 : 38} priority />
      <span className="tc-logo-text">Trivia Clan</span>
    </span>
  );
}

export function BuzzerShell({ children, name }: { children: React.ReactNode; name?: string }) {
  const path = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [path]);
  const [pinned, setPinned] = useState(false);
  const [peek, setPeek] = useState(false);
  const [suppressPeek, setSuppressPeek] = useState(false);
  const expanded = pinned || (peek && !suppressPeek);
  useEffect(() => {
    try { setPinned(localStorage.getItem("tc:desktop-sidebar") === "open"); } catch {}
  }, []);
  function pinSidebar() {
    const next = !pinned;
    setPinned(next);
    setSuppressPeek(!next);
    try { localStorage.setItem("tc:desktop-sidebar", next ? "open" : "closed"); } catch {}
  }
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
    if (path === target || (path === "/leagues" && target === "/home")) return true;
    const isPractice = ["/practice", "/review", "/ultimate"].includes(path);
    if (target === "/practice" && isPractice) return true;
    if (target === "/play" && isPractice && goal !== "competition") return true;
    if (target === "/mastery" && path === "/profile") return true;
    return false;
  }
  return (
    <div className="buzzer-app tc-app-shell" data-section={path} data-experience={goal} data-sidebar-pinned={pinned}>
      <div className="bz-layout">
        <header className="bz-header">
          <Link href="/home" className="tc-header-brand" aria-label="Trivia Clan home">
            <TriviaClanLogo compact />
          </Link>
          {goal !== "curiosity" && goal !== "host" && <span className="bz-experience-label">{sectionName}</span>}
          <div className="bz-header-actions">
            <button
              type="button"
              aria-label="Install Trivia Clan and notification settings"
              title="Install Trivia Clan and reminders"
              onClick={() => window.dispatchEvent(new Event("buzzer:open-install"))}
              className="bz-notification-button"
            >
              <span className="tc-header-icon"><Bell size={17} strokeWidth={1.75} aria-hidden="true" /></span>
            </button>
            <Link href="/account" className="bz-avatar" aria-label="Your account" aria-current={path === "/account" ? "page" : undefined}>
              <span className="tc-header-icon" aria-hidden="true">
                {name ? name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase() : <UserRound size={16} strokeWidth={1.75} />}
              </span>
            </Link>
          </div>
        </header>
        <aside
          className="tc-navigation"
          data-expanded={expanded}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && matchMedia("(hover: hover)").matches) setPeek(true);
          }}
          onPointerLeave={() => { setPeek(false); setSuppressPeek(false); }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !expanded) return;
            if (pinned) pinSidebar();
            else setSuppressPeek(true);
          }}
        >
          <div className="tc-nav-inner">
            <button className="tc-nav-toggle" type="button"
              aria-label={pinned ? "Collapse sidebar" : "Pin sidebar open"}
              aria-controls="tc-main-nav" aria-expanded={expanded} onClick={pinSidebar}>
              {pinned ? <PanelLeftClose size={19} /> : <PanelLeft size={19} />}
            </button>
            <nav id="tc-main-nav" className="bz-nav" aria-label={sectionName + " navigation"}>
              <span className="bz-nav-label">{sectionName}</span>
              {links.map(({ href, label, Icon }) => (
                <Link key={label} href={href} aria-label={label} aria-current={isCurrent(href) ? "page" : undefined}>
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </aside>
        <main className="bz-main" id="app-content" ref={mainRef}>
          <div className="bz-content" key={path}>{content}</div>
        </main>
        {overlays}
      </div>
    </div>
  );
}
