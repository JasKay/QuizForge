"use client";
import Link from "next/link";
import { ArrowRight, Globe2, Sparkles } from "lucide-react";
import { TriviaClanLogo } from "./buzzer-shell";

export function WelcomeHome() {
  return (
    <div className="buzzer-app tr-welcome">
      <header className="tc-welcome-header">
        <Link href="/" aria-label="Trivia Clan home"><TriviaClanLogo /></Link>
        <Link href="/login" className="tc-welcome-login">Sign in <ArrowRight size={16} /></Link>
      </header>
      <main className="tc-welcome-hero">
        <div className="tc-welcome-copy">
          <p className="tr-kicker">For the curious. And the competitive.</p>
          <h1>A little more<br />in the know.</h1>
          <p className="tr-welcome-intro">
            Play a quick round, prepare for a competition, or bring your team together over a good question.
          </p>
        </div>
        <div className="tr-welcome-art" aria-hidden="true">
          <div className="tr-welcome-backcard" />
          <div className="tr-welcome-fact">
            <span><Globe2 size={16} /> AROUND THE WORLD</span>
            <Globe2 className="tr-welcome-globe" size={145} strokeWidth={0.8} />
            <strong>One good question<br />leads to another.</strong>
            <div><span><Sparkles size={14} /> A little curiosity. A lot to discover.</span></div>
          </div>
        </div>
        <div className="tr-welcome-actions">
          <Link href="/onboarding" className="tr-button tr-button-ink">Get started <ArrowRight size={18} /></Link>
          <p>Free to start. Your progress goes with you.</p>
        </div>
      </main>
    </div>
  );
}
