const pages = new Set([
  "/", "/welcome", "/home", "/learn", "/learn/review", "/play", "/teams", "/mastery",
  "/login", "/signup", "/account", "/onboarding", "/leagues", "/badges", "/duel",
]);
const games = new Set(["/practice", "/review", "/profile", "/ultimate", "/rooms"]);
const publicPages = new Set(["/", "/welcome", "/login", "/signup", "/onboarding"]);
export const aliases: Record<string, string> = {
  "/app": "/home", "/dashboard": "/home", "/settings": "/account", "/progress": "/mastery",
};

export function routeKind(path: string) {
  if (pages.has(path)) return "page";
  if (games.has(path)) return "game";
  return null;
}

export function needsAccount(path: string) {
  return !publicPages.has(path);
}

export function authDestination(value: string | null | undefined) {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/home";
  try {
    const url = new URL(value, "https://www.triviaclan.com");
    return routeKind(url.pathname) && needsAccount(url.pathname) ? url.pathname + url.search + url.hash : "/home";
  } catch {
    return "/home";
  }
}

export function authLink(page: "/login" | "/onboarding", value?: string | null) {
  const next = authDestination(value);
  return next === "/home" ? page : page + "?next=" + encodeURIComponent(next);
}

export const roundReturns = {
  home: { href: "/home", label: "Back to home" },
  practice: { href: "/practice", label: "Back to practice" },
  play: { href: "/play", label: "Back to play" },
  progress: { href: "/mastery", label: "Back to progress" },
  badges: { href: "/badges", label: "Back to badges" },
  leagues: { href: "/leagues", label: "Back to leagues" },
  "league-home": { href: "/leagues?from=home", label: "Back to leagues" },
} as const;

export function roundReturn(from: string | null) {
  return Object.prototype.hasOwnProperty.call(roundReturns, from ?? "")
    ? roundReturns[from as keyof typeof roundReturns]
    : roundReturns.play;
}
