import "./globals.css";
import "./buzzer.css";
import "./learning.css";
import "./trivia.css";
import "./refinement.css";
import "./mastery.css";
import "./onboarding.css";
import "./personal-home.css";
import "./app-layout.css";
import "./competition.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppAnalytics } from "@/components/app-analytics";
import { PwaEnhancements } from "@/components/pwa-enhancements";

const font = localFont({
  src: "./fonts/dm-sans-latin.woff2",
  weight: "100 1000",
  variable: "--font-buzzer",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f6f0",
};

export const metadata: Metadata = {
  title: "Trivia Clan — Learn. Practice. Compete.",
  applicationName: "Trivia Clan",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Trivia Clan" },
  description:
    "Follow connected trivia trails, discover something new, and bring your knowledge to category games, Ultimate Challenge, and multiplayer HCASC-style matches.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={font.variable}>
        {children}
        {process.env.DISCORD_DUEL_ENABLED !== "1" && process.env.DISCORD_DUEL_AUTO_ENABLED !== "1" && <><PwaEnhancements /><AppAnalytics /></>}
      </body>
    </html>
  );
}
