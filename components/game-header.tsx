"use client";
import Link from "next/link";
import { useEffect } from "react";
import { unlockSound } from "@/lib/game";
import { ArrowLeft, UserRound } from "lucide-react";
import { TriviaClanLogo } from "./buzzer-shell";
export function GameHeader({ back = { href: "/play", label: "Back to play" } }: { back?: { href: string; label: string } }) {
  useEffect(() => {
    const resize = () =>
      document.documentElement.style.setProperty(
        "--app-height",
        (window.visualViewport?.height || window.innerHeight) + "px",
      );
    resize();
    window.addEventListener("pointerdown", unlockSound, { capture: true });
    window.addEventListener("keydown", unlockSound, { capture: true });
    window.visualViewport?.addEventListener("resize", resize);
    return () => {
      window.visualViewport?.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", unlockSound, true);
      window.removeEventListener("keydown", unlockSound, true);
    };
  }, []);
  return (
    <header className="trivia-header">
      <Link href={back.href} className="trivia-back" aria-label={back.label}>
        <ArrowLeft size={20} />
      </Link>
      <Link href="/home" aria-label="Trivia Clan home" className="trivia-wordmark">
        <TriviaClanLogo />
      </Link>
      <Link href="/account" className="trivia-profile" aria-label="My Profile">
        <UserRound size={21} />
      </Link>
    </header>
  );
}
