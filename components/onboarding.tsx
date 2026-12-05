"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import {
  ArrowLeft,
  ArrowRight,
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
type Step = 1 | 2 | 3 | 4 | 5;

const goals: {
  id: Goal;
  title: string;
  description: string;
  Icon: typeof Compass;
}[] = [
  {
    id: "curiosity",
    title: "Everyday Play",
    description: "Quick trivia, friendly competition, new facts and progress to show off.",
    Icon: Compass,
  },
  {
    id: "competition",
    title: "Competition Enthusiast",
    description: "Prepare deeply, master categories and sharpen the areas you want to improve.",
    Icon: Flag,
  },
  {
    id: "team",
    title: "Teams",
    description: "Bring colleagues or your institution together through shared trivia and team goals.",
    Icon: UsersRound,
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

const stepTitles: Record<Step, string> = {
  1: "First, what should we call you?",
  2: "Which Trivia Clan experience is for you?",
  3: "What would you like to explore?",
  4: "Create your account",
  5: "You’re in",
};

export function Onboarding() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const [step, setStep] = useState<Step>(1);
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
  const hasAccount = Boolean(user || accountCreated);
  const selectedGoal = goals.find((item) => item.id === goal);
  const firstName = (name || user?.name || "there").trim().split(/\s+/)[0];

  useEffect(() => {
    if (user?.name) setName((current) => current || user.name);
  }, [user?.name]);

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
    if (!goal) return;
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
        throw Error(data.error || "Your choices couldn’t be saved. Please try again.");
      }
      setPreferencesSaved(true);
      setNotice("");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Your choices couldn’t be saved.");
      return false;
    }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goal || !name.trim() || busy) return;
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
      saveSetupOnDevice();
      const saved = await savePreferences();
      if (!saved)
        setNotice("Your account is ready. Your choices are saved on this device and can be synced later.");
      setStep(5);
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn’t create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function finishExistingAccount() {
    if (!goal || busy) return;
    setBusy(true);
    setNotice("");
    const saved = await savePreferences();
    saveSetupOnDevice();
    setStep(5);
    if (!saved)
      setNotice("Your setup is saved on this device. We’ll sync it to your account when available.");
    setBusy(false);
  }

  async function enterTriviaClan() {
    if (!goal || !hasAccount || busy) return;
    setBusy(true);
    if (!preferencesSaved) await savePreferences();
    saveSetupOnDevice();
    router.push("/home");
  }

  const advanceFromName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length >= 2) setStep(2);
  };

  return (
    <main className="bz-onboarding">
      <header className="bz-onboarding-header">
        <Link href="/" aria-label="Trivia Clan home">
          <TriviaClanLogo />
        </Link>
        {hasAccount ? (
          <p>Your first steps in Trivia Clan</p>
        ) : (
          <p>
            Already have an account? <Link href="https://triviaclan.com/login">Sign in</Link>
          </p>
        )}
      </header>

      <div className="bz-onboarding-layout">
        <section className="bz-onboarding-intro">
          <span className="bz-eyebrow">
            {step === 5 ? "READY TO GO · 05 / 05" : `GETTING STARTED · 0${step} / 05`}
          </span>
          <h1>{step === 5 ? `You’re in, ${firstName}.` : stepTitles[step]}</h1>
          <p>
            {step === 1 && "Let’s make this feel like your space from the start."}
            {step === 2 && "Your choice shapes your home screen. You can still explore every part of Trivia Clan."}
            {step === 3 && "Pick up to three subjects or formats to shape your first visit. You can skip this for now."}
            {step === 4 && "Your account saves your setup and progress across devices."}
            {step === 5 && (goal === "competition" ? "Your competition practice has a home. Let’s build your next edge." : goal === "team" ? "Your team experience has a home. Let’s bring people together." : "Your next quick round is ready. Let’s play, learn and have some fun.")}
          </p>
          {step < 5 && (
            <div className="bz-onboarding-note">
              <Check size={17} aria-hidden="true" />
              <span>Quick setup. You can change your choices anytime.</span>
            </div>
          )}
        </section>

        <section className="bz-onboarding-choice" aria-live="polite">
          <div
            className="bz-onboarding-progress"
            role="progressbar"
            aria-label={`Step ${step} of 5`}
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuenow={step}
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <span key={value} className={value <= step ? "is-complete" : ""} aria-hidden="true" />
            ))}
          </div>

          {step === 1 && (
            <form className="bz-onboarding-account bz-onboarding-name-form" onSubmit={advanceFromName}>
              <label htmlFor="onboarding-name">Your name</label>
              <input
                id="onboarding-name"
                autoComplete="name"
                maxLength={48}
                minLength={2}
                onChange={(event) => setName(event.target.value)}
                placeholder="What should we call you?"
                required
                value={name}
                autoFocus
              />
              <button
                className="bz-primary bz-onboarding-continue"
                disabled={name.trim().length < 2}
                type="submit"
              >
                Continue <ArrowRight size={18} />
              </button>
            </form>
          )}

          {step === 2 && (
            <div className="bz-onboarding-options" role="group" aria-label="Choose what brings you here">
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

          {step === 3 && goal && selectedGoal && (
            <div className="bz-onboarding-focus">
              <div className="bz-onboarding-detail-head">
                <div>
                  <span className="bz-eyebrow">YOUR STARTING POINT</span>
                  <h2>{selectedGoal.title}</h2>
                </div>
                <span className="bz-onboarding-limit">Up to 3</span>
              </div>
              <p className="bz-onboarding-focus-copy">
                These shape your first mix. You can change them later.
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

          {step === 4 && !hasAccount && (
            <form className="bz-onboarding-account" onSubmit={createAccount}>
              <label htmlFor="onboarding-email">Email address</label>
              <input
                id="onboarding-email"
                autoComplete="email"
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
              <label htmlFor="onboarding-password">Password</label>
              <span className="bz-onboarding-password">
                <input
                  id="onboarding-password"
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
              {notice && <p className="bz-onboarding-error" role="alert">{notice}</p>}
              <button className="bz-primary bz-onboarding-continue" disabled={busy} type="submit">
                {busy ? "Creating your account…" : "Create account"} <ArrowRight size={18} />
              </button>
              <p className="bz-onboarding-account-note">
                Starting with your name, one account keeps everything together.
              </p>
            </form>
          )}

          {step === 4 && hasAccount && (
            <div className="bz-onboarding-existing">
              <span className="bz-onboarding-option-icon"><Check size={19} /></span>
              <div>
                <strong>{user?.name || name}</strong>
                <p>{user?.email || "You’re signed in. We’ll save this setup to your account."}</p>
              </div>
              {notice && <p className="bz-onboarding-error" role="alert">{notice}</p>}
            </div>
          )}

          {step === 5 && goal && selectedGoal && (
            <div className="bz-onboarding-celebration">
              <div className="bz-onboarding-confetti" aria-hidden="true">
                <span /><span /><span /><span /><span /><span />
                <div><Check size={34} strokeWidth={2.7} /></div>
              </div>
              <span className="bz-eyebrow">YOUR FIRST ROUND IS READY</span>
              <h2>{goal === "competition" ? "A stronger next practice starts here." : goal === "team" ? "Better team moments start here." : goal === "host" ? "Bring on a little friendly competition." : "Play a quick round. Learn something. Do it again."}</h2>
              <p>
                We’ll start with <strong>{selectedGoal.title.toLowerCase()}</strong>
                {focus.length ? ` and ${focus.join(", ")}.` : "."}
              </p>
              <div className="bz-onboarding-ready">
                <PartyPopper size={17} aria-hidden="true" />
                <span>Setup complete. Your progress is ready to grow.</span>
              </div>
              {notice && <p className="bz-onboarding-error" role="status">{notice}</p>}
            </div>
          )}

          <div className="bz-onboarding-actions">
            {step > 1 && step < 5 && (
              <button
                type="button"
                className="bz-onboarding-back"
                onClick={() => setStep((current) => (current - 1) as Step)}
              >
                <ArrowLeft size={16} /> Back
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                disabled={!goal}
                onClick={() => setStep(3)}
              >
                Continue <ArrowRight size={18} />
              </button>
            )}
            {step === 3 && (
              <>
                <button type="button" className="bz-primary bz-onboarding-continue" onClick={() => setStep(4)}>
                  Continue <ArrowRight size={18} />
                </button>
                <button type="button" className="bz-onboarding-skip" onClick={() => { setFocus([]); setStep(4); }}>
                  Skip for now
                </button>
              </>
            )}
            {step === 4 && hasAccount && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                disabled={busy}
                onClick={() => void finishExistingAccount()}
              >
                {busy ? "Saving…" : "Save and continue"} <ArrowRight size={18} />
              </button>
            )}
            {step === 5 && hasAccount && (
              <button
                type="button"
                className="bz-primary bz-onboarding-continue"
                disabled={busy}
                onClick={() => void enterTriviaClan()}
              >
                Open Trivia Clan <ArrowRight size={18} />
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
