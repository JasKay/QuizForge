"use client";

import { Analytics } from "@vercel/analytics/next";

export function AppAnalytics() {
  return <Analytics beforeSend={(event) => {
    try {
      const { pathname, hostname } = new URL(event.url, window.location.origin);
      if (hostname.endsWith(".discordsays.com") || pathname.startsWith("/arcade/discord-duel")) return null;
      if (pathname === "/arcade/guest-duel" || pathname.startsWith("/arcade/guest-duel/")) return null;
    } catch { return null; }
    return event;
  }} />;
}
