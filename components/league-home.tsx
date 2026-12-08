"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Trophy } from "lucide-react";
import { leagueTiers, rankedPointsPerAnswer, rankedQuestionCount, type LeagueSnapshot, type RankedRound } from "@/lib/leagues";
import { RoundPips, RoundQuestion } from "./round-art";
import { AnswerChoices } from "./answer-choices";
import { AppPageTitle, AppTrail } from "./compact-app-page";

async function leagueRequest<T>(data?: object): Promise<T> {
  const response = await fetch("/api/leagues", data ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  } : { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Couldn’t load leagues. Please try again.");
  return result as T;
}

export function LeagueHome() {
  const source = useSearchParams().get("from");
  const fromHome = source === "home";
  const [state, setState] = useState<LeagueSnapshot | null>(null);
  const [round, setRound] = useState<RankedRound | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [selection, choose] = useState<number | null>(null);
  const [resultSeen, setResultSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const questionTitle = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async () => {
    const data = await leagueRequest<LeagueSnapshot>();
    setState(data);
  }, []);
  const run = useCallback(async (task: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try { await task(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Please try again."); }
    finally { pending.current = false; setBusy(false); }
  }, []);
  useEffect(() => { void run(load); }, [load, run]);
  useEffect(() => {
    if (round) questionTitle.current?.focus({ preventScroll: true });
  }, [round, picks.length]);

  const current = round?.questions[picks.length];
  if (round && current) {
    const final = picks.length === round.questions.length - 1;
    return (
      <section className="tc-compact-page tc-ranked-q" aria-label="Daily ranked round">
        <div className="tc-league-round-top">
          <button type="button" className="tc-league-text" disabled={busy} onClick={() => setRound(null)}>Leave round</button>
          <span>Question {picks.length + 1} of {round.questions.length}</span>
        </div>
        <RoundPips total={round.questions.length} completed={picks.length} />
        <RoundQuestion subject={current.subject} prompt={current.prompt} headingRef={questionTitle} />
        <AnswerChoices options={current.choices} selected={selection === null ? undefined : current.choices[selection]}
          disabled={busy} onChoose={choice => choose(current.choices.indexOf(choice))} />
        {error && <p role="alert" className="tc-league-error">{error}</p>}
        <button className="tc-page-action" type="button" disabled={busy || selection === null} onClick={() => {
          if (selection === null || pending.current) return;
          const next = [...picks, selection];
          if (!final) { setPicks(next); choose(null); return; }
          void run(async () => {
            setState(await leagueRequest<LeagueSnapshot>({ action: "submit", day: round.day, picks: next }));
            setRound(null);
            setResultSeen(true);
          });
        }}>{busy ? "Saving score…" : final ? "Submit round" : "Next question"}<ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    );
  }
  const upNext = state && leagueTiers.find(tier => tier.points > state.points);
  const reset = state && new Date(state.resetAt).toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <section className="tc-compact-page tc-league-page" aria-label="Everyday leagues">
      {(fromHome || source === "play") && <AppTrail href={fromHome ? "/home" : "/play"}>{fromHome ? "Back to home" : "Back to play"}</AppTrail>}
      <AppPageTitle title="League" />
      {state && <ol className="tc-league-ladder" aria-label="League tiers">
        {leagueTiers.map(tier => <li key={tier.name} data-tier={tier.name}
          aria-current={state.member && state.tier === tier.name ? "step" : undefined}>
          <Trophy size={17} aria-hidden="true" /><strong>{tier.name}</strong>
          <small>{state.member && state.tier === tier.name ? "Your league" : `${tier.points.toLocaleString()} pts`}</small>
        </li>)}
      </ol>}
      {error && <p role="alert" className="tc-league-error">{error}</p>}
      {!state ? (busy ? <p role="status">Loading leagues…</p> : error ? (
        <button type="button" className="tc-page-action" onClick={() => void run(load)}>Try again</button>
      ) : null) : !state.member ? (
        <div className="tc-page-feature tc-league-invite" data-tone="spotlight">
          <div><h2>Join the weekly league</h2><p>Five questions a day. Earn {rankedPointsPerAnswer} points per correct answer.</p></div>
          <button type="button" className="tc-page-action" disabled={busy}
            onClick={() => void run(async () => setState(await leagueRequest<LeagueSnapshot>({ action: "join" })))}>
            {busy ? "Joining…" : "Join league"}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <div className="tc-league-standing" data-tier={state.tier}>
            <span className="tc-league-mark"><Trophy size={18} aria-hidden="true" /></span>
            <div><h2>{state.tier} League</h2><p>{state.alias} · {state.rank ? "Rank #" + state.rank + " of " + state.count : "Play a round to rank"}</p></div>
            <strong>{state.points.toLocaleString()} <small>pts</small></strong>
          </div>
          <p className="tc-league-note">
            {upNext ? (upNext.points - state.points).toLocaleString() + " points to " + upNext.name + "." : "You’re in the top league."} Resets {reset} at 00:00 UTC.
          </p>
          <div className="tc-page-feature" data-tone="spotlight">
            <div>
              <h2>{state.today ? (resultSeen ? "Round complete" : "Today’s round is done") : "Today’s ranked round"}</h2>
              <p>{state.today ? state.today.correct + "/" + rankedQuestionCount + " correct · +" + state.today.points + " points" : "Same five questions for everyone. One scored attempt."}</p>
            </div>
            {state.today ? <Link className="tc-league-text" href={`/practice?mode=quick&from=${fromHome ? "league-home" : "leagues"}`}>Play casually <ArrowRight size={15} aria-hidden="true" /></Link>
              : <button type="button" className="tc-page-action" disabled={busy} onClick={() => void run(async () => {
                const data = await leagueRequest<{ round?: RankedRound; state?: LeagueSnapshot }>({ action: "start" });
                if (data.state) setState(data.state);
                if (data.round) { setPicks([]); choose(null); setRound(data.round); }
              })}>{busy ? "Loading…" : "Start round"}<ArrowRight size={16} aria-hidden="true" /></button>}
          </div>
          <section className="tc-page-section" aria-labelledby="tc-league-board">
            <h2 id="tc-league-board">Weekly standings</h2>
            {state.standings.length === 0
              ? <p className="tc-league-note">No scored rounds in this league yet. Your first round puts you on the board.</p>
              : <ol className="tc-league-list" aria-label={state.tier + " standings"}>
                {state.standings.map(({ alias, rank, points, self }) => (
                  <li key={alias} data-self={self}>
                    <span>#{rank}</span><strong>{alias}{self && <small>You</small>}</strong><span>{points.toLocaleString()} pts</span>
                  </li>
                ))}
              </ol>}
          </section>
          <div className="tc-league-footer">
            <button type="button" className="tc-league-text" disabled={busy} onClick={() => void run(load)}>Refresh standings</button>
            <button type="button" className="tc-league-text" disabled={busy}
              onClick={() => void run(async () => setState(await leagueRequest<LeagueSnapshot>({ action: "leave" })))}>Hide me from standings</button>
          </div>
        </>
      )}
    </section>
  );
}
