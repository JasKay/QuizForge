import Link from "next/link";
import { TriviaClanLogo } from "@/components/buzzer-shell";

export default function NotFound() {
  return (
    <main className="tc-not-found">
      <Link href="/"><TriviaClanLogo /></Link>
      <h1>Page not found</h1>
      <p>This page may have moved, or the link may be incomplete.</p>
      <Link className="tr-button tr-button-ink" href="/">Back to Trivia Clan</Link>
    </main>
  );
}
