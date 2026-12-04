"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Check,
  Compass,
  Flag,
  PartyPopper,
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
    description: "Find a subject that catches your eye.",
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
    description: "Keep practice moving between sessions.",
    Icon: UsersRound,
  },
  {
    id: "host",
    title: "Bring a group together",
    description: "Make a good game for friends or colleagues.",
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

const focusByGoal: Record<Goal, string[]> = {
  curiosity: starterTopics,
  competition: ["HCASC", "Quizbowl", "Jeopardy", "General trivia"],
  team: ["HCASC", "Quizbowl", "General knowledge", "Company social"],
  host: ["Quick quiz", "Team trivia", "Ultimate Challenge", "Custom round"],
};

const destinationByGoal: Record<Goal, { href: string; label: string }> = {
  curiosity: { href: "/learn", label: "Start exploring" },
  competition: { href: "/practice", label: "Start practice" },
  team: { href: "/teams", label: "Go to your team" },
  host: { href: "/play", label: "Choose a game" },
};

export function Onboarding() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [focus, setFocus] = useState<string[]>([]);

  const selectedGoal = goals.find((item) => item.id === goal);
  const destination = goal ? destinationByGoal[goal] : null;

  function toggleFocus(item: string) {
    setFocus((current) =>
      current.includes(item)
        ? current.filter((value) => value !== item)
        : current.length < 3
          ? [...current, item]
          : current,
    );
  }

  function finishOnboarding() {
    if (!goal || !destination) return;
    try {
      localStorage.setItem(
        "buzzer:onboarding:v1",
        JSON.stringify({ goal, topics: focus, completedAt: Date.now() }),
      );
    } catch {}
    router.push(user ? destination.href : "/signup");
  }

  return (
    <main className="bz-onboarding">
      <header className="bz-onboarding-header">
        <Link href="/" aria-label="Buzzer home">
          <BuzzerLogo />
        </Link>
        {user ? (
          <p>Your first Buzzer setup</p>
        ) : (
          <p>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        )}
      </header>

      <div className="bz-onboarding-layout">
        <section className="bz-onboarding-intro">
          <span className="bz-eyebrow">
            {step === 3 ? "YOU’RE READY" : `GETTING STARTED · 0${step} / 03`}
          </span>
          <h1>
            {step === 1 && "What brings you to Buzzer?"}
            {step === 2 && "Where should we begin?"}
            {step === 3 && "Your next good question is waiting."}
          </h1>
          <p>
            {step === 1 && "Pick the path that feels most like you."}
            {step === 2 && "Choose a few interests. You can change these anytime."}
            {step === 3 && "Your Buzzer space is ready. Let’s make the first round count."}
          </p>
          {step !== 3 && (
            <div className="bz-onboarding-note">
              <BookOpen size={18} aria-hidden="true" />
              <span>One Buzzer. A path that fits you.</span>
            </div>
          )}
        </section>

        <section className="bz-onboarding-choice" aria-live="polite">
          <div className="bz-onboarding-progress" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((value) => (
              <span
                key={value}
                className={value <= step ? "is-complete" : ""}
                aria-hidden="true"
              />
            ))}
          </div>

          {step === 1 && (
            <div className="bz-onboarding-options" role="group" aria-label="Choose your path">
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
          )}

          {step === 2 && goal && selectedGoal && (
            <div className="bz-onboarding-focus">
              <div className="bz-onboarding-detail-head">
                <div>
                  <span className="bz-eyebrow">YOUR STARTING POINT</span>
                  <h2>{selectedGoal.title}</h2>
                </div>
                <span className="bz-onboarding-limit">Choose up to 3</span>
              </div>
              <p className="bz-onboarding-focus-copy">
                Pick anything that interests you. Or leave this open and explore as you go.
              </p>
              <div className="bz-onboarding-chips" role="group" aria-label="Choose topics or formats">
                {focusByGoal[goal].map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={focus.includes(item)}
                    className={focus.includes(item) ? "is-selected" : ""}
                    onClick={() => toggleFocus(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && goal && selectedGoal && destination && (
            <div className="bz-onboarding-celebration">
              <div className="bz-onboarding-confetti" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <div><Check size={34} strokeWidth={2.7} /></div>
              </div>
              <span className="bz-eyebrow">YOUR BUZZER STARTS HERE</span>
              <h2>A little curiosity goes a long way.</h2>
              <p>
                Your path: <strong>{selectedGoal.title}</strong>.{" "}
                {focus.length > 0
                  ? `We’ve added ${focus.join(", ")} to your starting mix.`
                  : "Choose a topic or format whenever you’re ready."}
              </p>
              <div className="bz-onboarding-ready">
                <PartyPopper size={17} aria-hidden="true" />
                <span>All set. Your first round is one tap away.</span>
              </div>
            </div>
          )}

          <div className="bz-onboarding-actions">
            {step > 1 && (
              <button
                type="button"
                className="bz-onboarding-back"
                onClick={() => setStep((current) => (current === 3 ? 2 : 1))}
              >
                <ArrowLeft size={16} /> Back
              </button>
            )}
            {step === 1 && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                disabled={!goal}
                onClick={() => setStep(2)}
              >
                Continue <ArrowRight size={18} />
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                onClick={() => setStep(3)}
              >
                Finish setup <ArrowRight size={18} />
              </button>
            )}
            {step === 3 && destination && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                onClick={finishOnboarding}
              >
                {user ? destination.label : "Create my account"} <ArrowRight size={18} />
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
