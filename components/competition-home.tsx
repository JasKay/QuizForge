import Link from "next/link";
import { ArrowRight, Crosshair, Layers3, RotateCcw, Swords, Timer, Trophy } from "lucide-react";
import type { MasteryProfile } from "@/lib/mastery";

const formats = [
  { title: "Face-Off", detail: "Head-to-head buzzer practice", icon: Swords, tone: "indigo", href: "/rooms?host=1&mode=classic" },
  { title: "Ultimate Challenge", detail: "10 spoken answers · 60 seconds", icon: Timer, tone: "amber", href: "/ultimate" },
  { title: "Full match", detail: "Three Face-Off rounds + Ultimate", icon: Trophy, tone: "teal", href: "/rooms?host=1&mode=hcasc" },
] as const;

export function CompetitionFormats() {
  return (
    <section className="cp-formats" aria-label="Competition formats">
      <header className="cp-section-heading">
        <h2>Match formats</h2><Link href="/rooms">Join a room <ArrowRight size={14} aria-hidden="true" /></Link>
      </header>
      <div className="cp-format-grid">
        {formats.map(({ title, detail, icon: Icon, tone, href }) => (
          <Link href={href} key={title} className="cp-format">
            <span className="cp-format-icon" data-tone={tone}><Icon size={19} aria-hidden="true" /></span>
            <span className="cp-format-copy"><strong>{title}</strong><small>{detail}</small></span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CompetitionHome({ mastery, preferred, due }: { mastery: MasteryProfile | null; preferred?: string; due: number | null }) {
  const focus = mastery?.domains.find(domain => domain.subject === mastery.focus && domain.attempts > 0);
  const topic = focus?.subject || mastery?.domains.find(domain => domain.subject === preferred)?.subject;
  const practice = topic ? "/practice?mode=category&from=home&subject=" + encodeURIComponent(topic) : "/practice";
  const reviewReady = !!due && due > 0;
  return (
    <div className="bz-segment-competition cp-page">
      <header className="cp-heading"><h1>Competition Prep</h1></header>
      <div className="cp-home-grid">
        <section className="cp-feature tc-app-spotlight" aria-label="Next session">
          <div className="cp-feature-copy">
            <div className="cp-tag"><Crosshair size={15} aria-hidden="true" /> Next session</div>
            <h2>{reviewReady ? "Review past questions" : topic || "Run a category drill"}</h2>
            <p>{reviewReady ? `${due} ${due === 1 ? "question" : "questions"} ready to revisit` : topic ? (focus ? "Your recommended focus" : "From your interests") : "Pick a topic and difficulty"}</p>
            <Link className="cp-cta tc-app-spotlight-action" href={reviewReady ? "/learn/review" : practice}>
              {reviewReady ? "Open review" : topic ? "Start drill" : "Choose a topic"} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="cp-target" aria-hidden="true"><Crosshair size={112} strokeWidth={0.75} /></div>
        </section>
        <section className="cp-training" aria-label="Training shortcuts">
          <Link href="/practice" className="cp-format">
            <span className="cp-format-icon" data-tone="indigo"><Layers3 size={18} aria-hidden="true" /></span>
            <span className="cp-format-copy"><strong>Category drills</strong><small>Choose a topic and difficulty</small></span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/learn/review" className="cp-format">
            <span className="cp-format-icon" data-tone="teal"><RotateCcw size={18} aria-hidden="true" /></span>
            <span className="cp-format-copy"><strong>Review queue</strong><small>{due === null ? "Revisit past questions" : due === 0 ? "Nothing due yet" : `${due} ready`}</small></span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/mastery" className="cp-format">
            <span className="cp-format-icon" data-tone="amber"><Trophy size={18} aria-hidden="true" /></span>
            <span className="cp-format-copy"><strong>Mastery</strong><small>{mastery?.attempts ? `${mastery.attempts.toLocaleString()} answers logged` : "See your strengths by topic"}</small></span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      </div>
      <CompetitionFormats />
    </div>
  );
}
