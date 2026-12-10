import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DiscordDuel from "./discord-duel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Trivia Clan · Discord Friend Duel",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function DiscordDuelPage() {
  const id = process.env.DISCORD_ACTIVITY_CLIENT_ID;
  if (process.env.DISCORD_DUEL_ENABLED !== "1" || !id || !/^\d{17,20}$/.test(id)
    || !/^[a-zA-Z0-9_-]{32,128}$/.test(process.env.DISCORD_DUEL_PILOT_KEY ?? "")) notFound();
  return <DiscordDuel clientId={id} />;
}
