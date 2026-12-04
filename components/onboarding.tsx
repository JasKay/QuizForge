"use client";

import { useState, type FormEvent } from "react";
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
  Eye,
  EyeOff,
  Flag,
  PartyPopper,
  UsersRound,
} from "lucide-react";
import { subjects } from "@/lib/questions";
import { TriviaClanLogo } from "./buzzer-shell";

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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [accountCreated, setAccountCreated] = useState(false);
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const hasAccount = !!user || accountCreated;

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

  function saveSetupOnDevice() {
    if (!goal || !destination) return;
    try {
      localStorage.setItem(
        "buzzer:onboarding:v1",
        JSON.stringify({ goal, topics: focus, completedAt: Date.now() }),
      );
    } catch {}
  }

  async function savePreferences() {
    if (!goal) return false;
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, focus }),
        cache: "no-store",
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw Error(data.error || "Your starting preferences couldn’t be saved.");
      }
      setPreferencesSaved(true);
      setNotice("");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Please try again.");
      return false;
    }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goal || busy) return;
    saveSetupOnDevice();
    setBusy(true);
    setNotice("");
    try {
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (result.error)
        throw Error(result.error.message || "Couldn’t create your account. Please try again.");
      setAccountCreated(true);
      const saved = await savePreferences();
      if (!saved)
        setNotice("Your account is ready. We couldn’t sync your choices yet; try again before you continue.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn’t create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function enterBuzzer() {
    if (!goal || !destination || busy) return;
    setBusy(true);
    try {
      if (!preferencesSaved && !(await savePreferences())) return;
      saveSetupOnDevice();
      router.push("/home");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="bz-onboarding">
      <header className="bz-onboarding-header">
        <Link href="/" aria-label="Trivia Clan home">
          <TriviaClanLogo />
        </Link>
        {hasAccount ? (
          <p>Your first step in Trivia Clan</p>
        ) : (
          <p>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        )}
      </header>

      <div className="bz-onboarding-layout">
        <section className="bz-onboarding-intro">
          <span className="bz-eyebrow">
            {step === 3
              ? hasAccount
                ? "YOU’RE READY · 03 / 03"
                : "CREATE YOUR ACCOUNT · 03 / 03"
              : `GETTING STARTED · 0${step} / 03`}
          </span>
          <h1>
            {step === 1 && "What brings you to Trivia Clan?"}
            {step === 2 && "Where should we begin?"}
            {step === 3 &&
              (hasAccount
                ? goal === "team"
                  ? "Your team’s next session starts here."
                  : goal === "competition"
                    ? "Your preparation starts here."
                    : goal === "host"
                      ? "Your next great game starts here."
                      : "Your next good question is waiting."
                : "Make your Trivia Clan account.")}
          </h1>
          <p>
            {step === 1 && "Pick the path that feels most like you."}
            {step === 2 && "Choose a few interests. You can change these anytime."}
            {step === 3 &&
              (hasAccount
                ? "Your Trivia Clan space is ready. Let’s make the first round count."
                : "One account keeps your choices and progress with you.")}
          </p>
          {step !== 3 && (
            <div className="bz-onboarding-note">
              <BookOpen size={18} aria-hidden="true" />
              <span>One platform. A path that fits you.</span>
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

          {step === 3 && goal && selectedGoal && destination && !hasAccount && (
            <form className="bz-onboarding-account" onSubmit={createAccount}>
              <label>
                Your name
                <input
                  autoComplete="name"
                  maxLength={48}
                  minLength={2}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="What should we call you?"
                  required
                  value={name}
                />
              </label>
              <label>
                Email address
                <input
                  autoComplete="email"
                  maxLength={254}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  type="email"
                  value={email}
                />
              </label>
              <label>
                Password
                <span className="bz-onboarding-password">
                  <input
                    autoComplete="new-password"
                    maxLength={128}
                    minLength={10}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 10 characters"
                    required
                    type={passwordVisible ? "text" : "password"}
                    value={password}
                  />
                  <button
                    aria-label={passwordVisible ? "Hide password" : "Show password"}
                    onClick={() => setPasswordVisible((visible) => !visible)}
                    type="button"
                  >
                    {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
              {notice && (
                <p className="bz-onboarding-error" role="alert">
                  {notice}
                </p>
              )}
              <button
                className="bz-primary bz-onboarding-continue"
                disabled={busy}
                type="submit"
              >
                {busy ? "Creating your account…" : "Create account & start"}
                <ArrowRight size={18} />
              </button>
              <p className="bz-onboarding-account-note">
                Your account will work on your other devices too.
              </p>
            </form>
          )}

          {step === 3 && goal && selectedGoal && destination && hasAccount && (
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
              <span className="bz-eyebrow">YOUR TRIVIA CLAN STARTS HERE</span>
              <h2>
                {goal === "team"
                  ? "Your team’s next session starts here."
                  : goal === "competition"
                    ? "Your prep starts now."
                    : goal === "host"
                      ? "Your next great game starts here."
                      : "A little curiosity goes a long way."}
              </h2>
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
              {notice && (
                <p className="bz-onboarding-error" role="alert">
                  {notice}
                </p>
              )}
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
            {step === 3 && destination && hasAccount && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                disabled={busy}
                onClick={() => void enterBuzzer()}
              >
                Open my space <ArrowRight size={18} />
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
