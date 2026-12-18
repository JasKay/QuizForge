import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GuestDuel from "./guest-duel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Friend duel | Trivia Clan",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function GuestDuelPage() {
  if (process.env.GUEST_DUEL_ENABLED !== "1") notFound();
  return <GuestDuel />;
}
