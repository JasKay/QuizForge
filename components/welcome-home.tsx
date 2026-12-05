"use client";
import Link from "next/link";
import { ArrowRight, Globe2, Sparkles } from "lucide-react";
import { TriviaClanLogo } from "./buzzer-shell";
export function WelcomeHome() {
  return (
    <div className="buzzer-app tr-welcome">
      <header>
        <TriviaClanLogo />
        <Link href="https://triviaclan.com/login">
          Sign in
          <ArrowRight size={15} />
        </Link>
      </header>
      <main>
        <p className="tr-kicker">FOR THE CURIOUS. AND THE COMPETITIVE.</p>
        <h1>
          A little more
          <br />
          in the know.
        </h1>
        <p className="tr-welcome-intro">
          Explore trivia, prepare for a competition, or practise with your team.
          <br />
          One place to get sharper at what you love.
        </p>
        <div className="tr-welcome-art" aria-hidden="true">
          <div className="tr-welcome-backcard" />
          <div className="tr-welcome-fact">
            <span>
              <Globe2 size={16} />
              AROUND THE WORLD
            </span>
            <Globe2 className="tr-welcome-globe" size={145} strokeWidth={0.8} />
            <strong>
              One good question
              <br />
              leads to another.
            </strong>
            <div>
              <span>
                <Sparkles size={14} />A little curiosity. A lot to discover.
              </span>
              <ArrowRight size={18} />
            </div>
          </div>
          <span className="tr-welcome-sticker">
            Learn.
            <br />
            Play.
            <br />
            Repeat.
          </span>
        </div>
      </main>
      <section className="tr-welcome-actions">
        <Link href="https://triviaclan.com/onboarding" className="tr-button tr-button-ink">
          Get started
          <ArrowRight size={18} />
        </Link>
        <p>Create your free account to start playing and keep your progress.</p>
      </section>
    </div>
  );
}
