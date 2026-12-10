"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Check, CircleUserRound, LoaderCircle, RotateCcw, Swords, Trophy, Zap } from "lucide-react";
import { botDifficulties, duelLength, type BotDifficulty, type DuelPlayer, type DuelState } from "@/lib/duels";
import { AnswerChoices } from "./answer-choices";
import { AppPageTitle, AppTrail } from "./compact-app-page";
import { RoundPips, RoundQuestion } from "./round-art";

type Command = { action: "find" | "bot" | "pulse" | "cancel" | "forfeit" | "answer"; duel?: string; index?: number; choice?: number; difficulty?: BotDifficulty };

function Player({ player, side }: { player: DuelPlayer; side: "you" | "opponent" }) {
  return <div className="tc-duel-player" data-side={side}>
    {player.cpu ? <Bot size={21} aria-hidden="true" /> : <CircleUserRound size={21} aria-hidden="true" />}
    <span><strong>{side === "you" ? "You" : player.name}</strong>
      <small>{player.cpu ? `CPU · ${levelName(player.cpu)}${player.locked ? " · Locked in" : ""}`
        : player.locked ? "Locked in" : side === "you" ? (player.name === "You" ? "Player" : player.name) : "Opponent"}</small></span>
    <b>{player.points.toLocaleString()} <small>pts</small></b>
  </div>;
}

const levelName = (level: BotDifficulty) => level[0].toUpperCase() + level.slice(1);
const CPU_WAIT_MS = 7000;

export function DuelHome() {
  const [snapshot, setSnapshot] = useState<DuelState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [exit, setExit] = useState(false);
  const [clock, setClock] = useState(0);
  const [showCPU, setShowCPU] = useState(false);
  const offset = useRef(0);
  const inflight = useRef<{ controller: AbortController; pulse: boolean } | null>(null);
  const stateRef = useRef<DuelState | null>(null);
  const alive = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const dispatched = useCallback(async (command: Command) => {
    const pulse = command.action === "pulse";
    if (inflight.current) {
      if (pulse || !inflight.current.pulse) return;
      inflight.current.controller.abort();
    }
    const request = { controller: new AbortController(), pulse };
    inflight.current = request;
    const start = performance.now();
    if (!pulse) { setBusy(true); setError(""); }
    try {
      const response = await fetch("/api/duels", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command), signal: AbortSignal.any([request.controller.signal, AbortSignal.timeout(8000)]),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Couldn’t reach the challenge.");
      if (!alive.current || inflight.current !== request) return;
      const next = result as DuelState;
      offset.current = next.now - Date.now() + Math.min(250, (performance.now() - start) / 2);
      stateRef.current = next;
      setClock(next.now);
      setSnapshot(next);
      setError("");
    } catch (e) {
      if (alive.current && inflight.current === request) setError(e instanceof Error ? e.message : "Couldn’t reach the challenge.");
    } finally {
      if (inflight.current === request) {
        inflight.current = null;
        if (!pulse && alive.current) setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    const autostart = new URLSearchParams(window.location.search).get("find") === "1";
    if (autostart) window.history.replaceState(null, "", "/duel");
    void dispatched({ action: autostart ? "find" : "pulse" });
    const poll = window.setInterval(() => {
      const state = stateRef.current?.state;
      if (!document.hidden && state !== "idle" && state !== "finished") void dispatched({ action: "pulse" });
    }, 750);
    const tick = window.setInterval(() => {
      if (stateRef.current && ["ready", "question", "reveal"].includes(stateRef.current.state))
        setClock(Date.now() + offset.current);
    }, 100);
    const cancelOnLeave = () => {
      if (stateRef.current?.state === "searching") void fetch("/api/duels", {
        method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      }).catch(() => {});
    };
    window.addEventListener("pagehide", cancelOnLeave);
    return () => {
      alive.current = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener("pagehide", cancelOnLeave);
      cancelOnLeave();
    };
  }, [dispatched]);

  const searching = snapshot?.state === "searching";
  useEffect(() => {
    if (!searching) { setShowCPU(false); return; }
    const delay = window.setTimeout(() => setShowCPU(true), CPU_WAIT_MS);
    return () => window.clearTimeout(delay);
  }, [searching]);

  const live = snapshot && "duel" in snapshot ? snapshot : null;
  const questionIndex = live?.index;
  useEffect(() => {
    if (snapshot?.state === "question" || snapshot?.state === "finished") title.current?.focus({ preventScroll: true });
  }, [questionIndex, snapshot?.state]);

  if (!live) {
    return <section className="tc-compact-page tc-duel" aria-label="Challenge">
      <AppTrail href="/play">Back to play</AppTrail>
      <AppPageTitle title="Challenge" />
      <div className="tc-duel-hero">
        <Swords size={29} aria-hidden="true" />
        {searching ? <><h2><LoaderCircle size={16} className="tc-duel-spin" aria-hidden="true" />Looking for a player</h2><p role="status">Searching live players…</p></> :
          <><h2>One-on-one</h2><p>10 questions. Fast, correct answers earn more points.</p></>}
        <button type="button" className="tc-page-action" disabled={busy || (!snapshot && !error)} onClick={() => void dispatched({ action: searching ? "cancel" : "find" })}>
          {searching ? "Cancel search" : "Find opponent"}
        </button>
      </div>
      {searching && showCPU && <section className="tc-duel-cpu" aria-labelledby="tc-cpu-title">
        <h2 id="tc-cpu-title"><Bot size={18} aria-hidden="true" /> Play a CPU opponent</h2>
        <div>{botDifficulties.map(difficulty => <button type="button" className="tc-page-action" key={difficulty}
          disabled={busy} onClick={() => void dispatched({ action: "bot", difficulty })}>{levelName(difficulty)}</button>)}</div>
      </section>}
      {error && <p className="tc-duel-error" role="alert">{error}</p>}
    </section>;
  }

  const seconds = live.remainingUntil === null ? 0 : Math.max(0, Math.ceil((live.remainingUntil - clock) / 1000));
  const pendingAnswer = live.state === "question" && live.selected !== null;
  const finished = live.state === "finished";
  return <section className="tc-compact-page tc-duel" aria-label="One-on-one challenge">
    {finished ? <AppTrail href="/play">Back to play</AppTrail> :
      <button type="button" className="tc-duel-leave" onClick={() => setExit(!exit)}>{exit ? "Keep playing" : "Leave duel"}</button>}
    {exit && !finished && <div className="tc-duel-confirm">
      <p>Leaving gives your opponent the win.</p>
      <button type="button" className="tc-page-action" disabled={busy} onClick={() => { setExit(false); void dispatched({ action: "forfeit", duel: live.duel }); }}>Forfeit duel</button>
    </div>}
    <div className="tc-duel-versus"><Player side="you" player={live.player} /><span aria-hidden="true">VS</span><Player side="opponent" player={live.opponent} /></div>
    {finished ? <div className="tc-duel-hero tc-duel-results">
      <Trophy size={29} aria-hidden="true" />
      <h1 ref={title} tabIndex={-1}>{live.outcome === "win" ? "You win!" : live.outcome === "draw" ? "It’s a draw" : "Opponent wins"}</h1>
      <p>{live.forfeited ? "Duel ended by forfeit." : `${live.player.correct} / ${duelLength} correct`}</p>
      <button type="button" className="tc-page-action" disabled={busy} onClick={() => void dispatched({ action: "find" })}>
        <RotateCcw size={16} aria-hidden="true" /> Find another opponent
      </button>
      {live.opponent.cpu && <button type="button" className="tc-duel-cpu-replay" disabled={busy}
        onClick={() => void dispatched({ action: "bot", difficulty: live.opponent.cpu ?? undefined })}>
        Another {levelName(live.opponent.cpu)} CPU
      </button>}
    </div> : live.state === "ready" ? <div className="tc-duel-hero tc-duel-countdown">
      <Zap size={24} aria-hidden="true" /><h1>{live.opponent.cpu ? "CPU match" : "Opponent found"}</h1><strong role="timer" aria-label={`Starting in ${seconds} seconds`}>{Math.max(1, seconds)}</strong>
    </div> : <>
      <div className="tc-duel-question-top"><strong>Question {live.index + 1} of {duelLength}</strong>
        {live.state === "question" && <span role="timer" aria-label={seconds + " seconds left"}>{seconds}s</span>}</div>
      <RoundPips total={duelLength} completed={live.index + (live.state === "reveal" ? 1 : 0)} current={live.index} />
      {live.question && <>
        <RoundQuestion subject={live.question.subject} prompt={live.question.prompt} headingRef={title} />
        <AnswerChoices options={live.question.choices} selected={live.selected === null ? undefined : live.question.choices[live.selected]}
          correctChoice={live.answer === null ? undefined : live.question.choices[live.answer]}
          disabled={busy || pendingAnswer || live.state !== "question" || seconds === 0}
          onChoose={choice => void dispatched({ action: "answer", duel: live.duel, index: live.index, choice: live.question!.choices.indexOf(choice) })} />
      </>}
      {pendingAnswer && <p className="tc-duel-recap" role="status"><Check size={16} aria-hidden="true" />Answer locked in</p>}
      {live.state === "reveal" && <p className="tc-duel-recap" role="status">{live.earned ? `Correct · +${live.earned} points` : live.selected === null ? "Time’s up" : "Not quite"}<span>{live.index + 1 === duelLength ? "Calculating results…" : "Next question…"}</span></p>}
    </>}
    {error && <p className="tc-duel-error" role="alert">Connection interrupted. {finished ? "Try again." : "Reconnecting…"}</p>}
  </section>;
}
