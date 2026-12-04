"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Compass,
  Flag,
  UsersRound,
} from "lucide-react";
import { subjects } from "@/lib/questions";
import { BuzzerLogo } from "./buzzer-shell";

type Goal = "curiosity" | "competition" | "team" | "host";

const goals: {
  id: Goal;
  title: string;
  description: string;
  Icon: typeof Compass;
}[] = [
  {
    id: "curiosity",
    title: "Explore and learn",
    description: "Find a trail that catches your eye.",
    Icon: Compass,
  },
  {
    id: "competition",
    title: "Prepare for a competition",
    description: "Build for HCASC, Quizbowl, Jeopardy and more.",
    Icon: Flag,
  },
  {
    id: "team",
    title: "Practise with a team",
    description: "Keep practice going between sessions.",
    Icon: UsersRound,
  },
  {
    id: "host",
    title: "Bring a group together",
    description: "Play a trivia round with friends or colleagues.",
    Icon: BriefcaseBusiness,
  },
];

const starterTopics = [
  "History",
  "Science",
  "Literature",
  "Geography",
  "Arts",
  "Sports",
  "General Knowledge",
  "African American History",
].filter((subject) => subjects.includes(subject));

export function Onboarding() {
  const router = useRouter();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [topics, setTopics] = useState<string[]>([]);

  function toggleTopic(subject: string) {
    setTopics((current) =>
      current.includes(subject)
        ? current.filter((item) => item !== subject)
        : current.length < 3
          ? [...current, subject]
          : current,
    );
  }

  function continueToBuzzer() {
    if (!goal) return;

    try {
      localStorage.setItem(
        "buzzer:onboarding:v1",
        JSON.stringify({ goal, topics, completedAt: Date.now() }),
      );
    } catch {}

    if (goal === "team") {
      router.push("/teams");
      return;
    }
    if (goal === "host") {
      router.push("/play");
      return;
    }
    if (goal === "competition") {
      router.push("/practice");
      return;
    }

    const subject = topics[0];
    router.push(subject ? `/learn?subject=${encodeURIComponent(subject)}` : "/learn");
  }

  return (
    <main className="bz-onboarding">
      <header className="bz-onboarding-header">
        <Link href="/" aria-label="Buzzer home">
          <BuzzerLogo />
        </Link>
        <p>
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </header>

      <div className="bz-onboarding-layout">
        <section className="bz-onboarding-intro">
          <span className="bz-eyebrow">A GOOD PLACE TO BEGIN</span>
          <h1>What brings you to Buzzer?</h1>
          <p>
            Choose what you came for. You can switch paths anytime.
          </p>
          <div className="bz-onboarding-note">
            <BookOpen size={18} aria-hidden="true" />
            <span>One Buzzer. A path that fits you.</span>
          </div>
        </section>

        <section className="bz-onboarding-choice" aria-label="Choose your starting point">
          <div className="bz-onboarding-options" role="group" aria-label="What brings you to Buzzer?">
            {goals.map(({ id, title, description, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={goal === id}
                className={`bz-onboarding-option${goal === id ? " is-selected" : ""}`}
                onClick={() => setGoal(id)}
              >
                <span className="bz-onboarding-option-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="bz-onboarding-option-copy">
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <span className="bz-onboarding-radio" aria-hidden="true" />
              </button>
            ))}
          </div>

          {goal && (
            <div className="bz-onboarding-detail" aria-live="polite">
              {goal === "curiosity" && (
                <>
                  <div className="bz-onboarding-detail-head">
                    <div>
                      <span className="bz-eyebrow">YOUR FIRST FOCUS</span>
                      <h2>What are you curious about?</h2>
                    </div>
                    <span className="bz-onboarding-limit">Choose up to 3</span>
                  </div>
                  <div className="bz-onboarding-chips" role="group" aria-label="Topics to explore">
                    {starterTopics.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={topics.includes(item)}
                        className={topics.includes(item) ? "is-selected" : ""}
                        onClick={() => toggleTopic(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {goal === "competition" && (
                <div className="bz-onboarding-next-step">
                  <span className="bz-eyebrow">YOUR NEXT STEP</span>
                  <h2>Jump into a focused practice round.</h2>
                  <p>Answer, review, and keep building your range.</p>
                </div>
              )}

              {goal === "team" && (
                <div className="bz-onboarding-next-step">
                  <span className="bz-eyebrow">YOUR NEXT STEP</span>
                  <h2>Create or join your team.</h2>
                  <p>Set it up on the Teams page.</p>
                </div>
              )}

              {goal === "host" && (
                <div className="bz-onboarding-next-step">
                  <span className="bz-eyebrow">YOUR NEXT STEP</span>
                  <h2>Create a room, then invite your group.</h2>
                  <p>Choose a format and share the room code from Play.</p>
                </div>
              )}
            </div>
          )}

          <div className="bz-onboarding-actions">
            <button
              type="button"
              className="bz-primary bz-onboarding-continue"
              disabled={!goal}
              onClick={continueToBuzzer}
            >
              {goal === "team"
                ? "Go to Teams"
                : goal === "host"
                  ? "Choose a game"
                  : goal === "competition"
                    ? "Start practice"
                    : "Start exploring"}
              <ArrowRight size={18} />
            </button>
            <Link href="/learn" className="bz-onboarding-skip">
              Skip setup
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
