"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  Award,
  CirclePlay,
  Flag,
  Gamepad2,
  Home,
  Heart,
  UsersRound,
  UserRound,
  Trophy,
  Zap,
  Target,
} from "lucide-react";
import { quickRoundSize } from "@/lib/solo-round";
import { isValidElement } from "react";
import { flattenScreens } from "./viewport-pages";

type Goal = "curiosity" | "competition" | "team" | "host";
const ExperienceContext = createContext<Goal>("curiosity");
export const useExperience = () => useContext(ExperienceContext);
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
    { href: "/leagues", label: "League", Icon: Trophy },
    { href: "/badges", label: "Badges", Icon: Award },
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
    { href: "/leagues", label: "League", Icon: Trophy },
    { href: "/badges", label: "Badges", Icon: Award },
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

export function BuzzerShell({ children, name, accountId }: { children: React.ReactNode; name?: string; accountId?: string }) {
  const path = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const [playerXP, setPlayerXP] = useState<{ accountId: string; xp: number } | null>(null);
  useEffect(() => {
    if (!accountId) return;
    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      const current = controller = new AbortController();
      void fetch("/api/mastery", { cache: "no-store", signal: current.signal })
        .then(response => response.ok ? response.json() : null)
        .then(data => {
          if (!current.signal.aborted && Number.isFinite(data?.xp) && data.xp >= 0)
            setPlayerXP({ accountId, xp: data.xp });
        })
        .catch(() => {});
    };
    load();
    window.addEventListener("buzzer-mastery-saved", load);
    return () => { controller?.abort(); window.removeEventListener("buzzer-mastery-saved", load); };
  }, [accountId]);
  const xp = playerXP && playerXP.accountId === accountId ? playerXP.xp : null;
  const firstName = name?.trim().split(/\s+/)[0];
  useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [path]);
  const [peek, setPeek] = useState(false);
  const [keyboardPeek, setKeyboardPeek] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const expanded = (peek || keyboardPeek) && !dismissed;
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
  const everydayPlayer = goal === "curiosity" || goal === "host";
  const sectionName = goal === "competition" ? "Competition prep" : goal === "team" ? "Team space" : "";
  function isCurrent(href: string) {
    const target = href.split("?")[0];
    if (path === target || (target === "/learn" && path === "/learn/review")) return true;
    const everyday = goal === "curiosity" || goal === "host";
    if (path === "/leagues" && !everyday && target === "/home") return true;
    if (everyday && ["/rooms", "/duel"].includes(path) && target === "/play") return true;
    const isPractice = ["/practice", "/review", "/ultimate"].includes(path);
    if (target === "/practice" && isPractice) return true;
    if (target === "/play" && isPractice && goal !== "competition") return true;
    if (target === "/mastery" && path === "/profile") return true;
    return false;
  }
  return (
    <ExperienceContext.Provider value={goal}>
    <div className="buzzer-app tc-app-shell" data-section={path} data-experience={goal}>
      <div className="bz-layout">
        <header className="bz-header">
          <Link href="/home" className="tc-header-brand" aria-label="Trivia Clan home">
            <TriviaClanLogo compact />
          </Link>
          {goal !== "curiosity" && goal !== "host" && <span className="bz-experience-label">{sectionName}</span>}
          <div className="bz-header-actions">
            {accountId && everydayPlayer && <span className="tc-header-hearts" title={quickRoundSize + " lives in each Quick Play round"}>
              <Heart size={15} fill="currentColor" aria-hidden="true" /><b>{quickRoundSize}</b><span className="sr-only"> lives in your next Quick Play round</span>
            </span>}
            {accountId && <Link href="/mastery" className="tc-header-xp" aria-label={xp === null ? "XP, open Progress" : `${xp.toLocaleString()} XP, open Progress`} title={xp === null ? "XP" : `${xp.toLocaleString()} XP`}>
              <span><Zap size={15} fill="currentColor" aria-hidden="true" />
                <b>{xp === null ? "–" : xp < 100_000 ? xp.toLocaleString() : new Intl.NumberFormat(undefined, { notation: "compact" }).format(xp)}</b> XP
              </span>
            </Link>}
            <Link href="/account" className="bz-avatar" aria-label="Your account" aria-current={path === "/account" ? "page" : undefined}>
              <span className="tc-header-icon" aria-hidden="true">
                {name ? name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase() : <UserRound size={16} strokeWidth={1.75} />}
              </span>
              {firstName && <span className="tc-header-name" aria-hidden="true">{firstName}</span>}
            </Link>
          </div>
        </header>
        <aside
          className="tc-navigation"
          data-expanded={expanded}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && matchMedia("(hover: hover)").matches) setPeek(true);
          }}
          onPointerLeave={() => { setPeek(false); setDismissed(false); }}
          onFocus={(event) => {
            if (event.target.matches(":focus-visible")) {
              setKeyboardPeek(true);
              setDismissed(false);
            }
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setKeyboardPeek(false);
              setDismissed(false);
            }
          }}
          onKeyDown={(event) => { if (event.key === "Escape") setDismissed(true); }}
        >
          <div className="tc-nav-inner">
            <nav id="tc-main-nav" className="bz-nav" aria-label={sectionName ? sectionName + " navigation" : "Main navigation"}>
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
    </ExperienceContext.Provider>
  );
}
