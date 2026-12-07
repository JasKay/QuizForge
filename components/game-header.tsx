"use client";
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { unlockSound } from "@/lib/game";
import { ArrowLeft, UserRound } from "lucide-react";
import { TriviaClanLogo } from "./buzzer-shell";
export function GameHeader() {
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
  const path = usePathname();
  const back = path === "/review" ? "/mastery" : "/play";
  return (
    <header className="trivia-header">
      <Link href={back} className="trivia-back" aria-label={path === "/review" ? "Back to progress" : "Back to play"}>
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
