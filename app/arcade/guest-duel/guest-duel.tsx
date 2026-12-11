"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";

export type Snapshot = {
  state: "waiting" | "countdown" | "question" | "reveal" | "finished";
  index?: number;
  remaining?: number;
  question?: { prompt: string; subject: string; choices: string[] } | null;
  selected?: number | null;
  answer?: number | null;
  you?: number;
  other?: number;
};
type Seat = { room: string; token: string };
export type DuelResult = { room?: string; token?: string; snapshot: Snapshot };

class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
async function send(body: Record<string, unknown>, signal?: AbortSignal, pilotKey?: string, autoTicket?: string) {
  const response = await fetch(autoTicket ? "/api/discord-duel" : "/api/guest-duel", {
    method: "POST", headers: { "Content-Type": "application/json", ...(pilotKey ? { "X-Trivia-Discord-Pilot": pilotKey } : {}) },
    body: JSON.stringify(autoTicket ? {action:body.action,ticket:autoTicket,turn:body.turn,choice:body.choice} : body), signal, cache: "no-store", credentials: "omit",
  });
  const json = await response.json();
  if (!response.ok) throw new RequestError(json.error || "The room is temporarily unavailable.", response.status);
  return json as DuelResult;
}

const primary = "min-h-11 rounded-xl bg-[#d7fa52] px-5 py-2.5 text-sm font-bold text-[#171a19] hover:bg-[#e0ff78]";
const outline = "min-h-11 rounded-xl border border-[#858e7f] px-4 py-2.5 text-sm font-bold hover:bg-white/10";

export default function GuestDuel({ discordPilotKey, discordAuto }: { discordPilotKey?: string; discordAuto?: {ticket:string;snapshot:Snapshot} } = {}) {
  const [code, setCode] = useState("");
  const [seat, setSeat] = useState<Seat | null>(discordAuto ? {room:"",token:""} : null);
  const [match, setMatch] = useState<Snapshot | null>(discordAuto?.snapshot ?? null);
  const [invite, setInvite] = useState("");
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const version = useRef(0);
  const phase = match?.state;

  useEffect(() => {
    if (discordPilotKey || discordAuto) return;
    const room = new URLSearchParams(location.hash.slice(1)).get("room");
    if (room) {
      setCode(room);
      history.replaceState(history.state, "", location.pathname);
    }
  }, [discordPilotKey, discordAuto]);

  useEffect(() => {
    if (!seat || phase === "finished") return;
    let active = true;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (!active) return;
      if (document.visibilityState === "visible") {
        const started = ++version.current;
        try {
          const result = await send({ action: "pulse", ...seat }, controller.signal, discordPilotKey, discordAuto?.ticket);
          if (active && started === version.current) setMatch(result.snapshot);
        } catch (e) {
          if (!active) return;
          if (e instanceof RequestError && e.status === 404) {
            if (started === version.current) {
              setSeat(null);
              setMatch(null);
              setError(e.message);
            }
            return;
          }
        }
      }
      if (active) timer = setTimeout(poll, phase === "waiting" ? 1800 : 950);
    }
    timer = setTimeout(poll, 350);
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [seat, phase, discordPilotKey, discordAuto]);

  async function enter(action: "create" | "join") {
    setError("");
    setLocked(true);
    try {
      const result = await send({ action, room: code.trim() }, undefined, discordPilotKey);
      if (!result.room || !result.token) throw new Error("This room is unavailable.");
      setSeat({ room: result.room, token: result.token });
      setInvite(discordPilotKey ? result.room : location.origin + location.pathname + "#room=" + encodeURIComponent(result.room));
      setMatch(result.snapshot);
    } catch (e) {
      setError(e instanceof RequestError ? e.message : "Couldn’t reach the room. Please try again.");
    } finally { setLocked(false); }
  }

  async function pick(choice: number) {
    if (!seat || phase !== "question" || match?.selected != null || locked) return;
    const started = ++version.current;
    setLocked(true);
    setError("");
    try {
      const result = await send({ action: "answer", ...seat, turn: match?.index, choice }, undefined, discordPilotKey, discordAuto?.ticket);
      if (version.current === started) setMatch(result.snapshot);
    } catch (e) {
      setError(e instanceof RequestError ? e.message : "Couldn’t submit that answer.");
    } finally { setLocked(false); }
  }

  function clear() {
    version.current++;
    setSeat(null);
    setMatch(null);
    setCode("");
    setCopied(false);
    setError("");
  }
  const title = !seat ? "Challenge a friend" :
    phase === "waiting" ? "Waiting for your friend" :
    phase === "countdown" ? "Get ready" :
    phase === "finished" ? (match?.you === match?.other ? "It’s a draw." : (match?.you ?? 0) > (match?.other ?? 0) ? "You win." : "Your opponent wins.") :
    match?.question?.prompt ?? "One moment…";

  return (
    <main className="h-dvh overflow-y-auto bg-[#171a19] p-5 text-[#f7f5ee] sm:p-8">
      <section className="mx-auto flex min-h-full max-w-lg flex-col justify-center gap-4 py-4">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#decbff]">Trivia Clan · Friend duel</p>
        {(phase === "question" || phase === "reveal" || phase === "countdown" || phase === "finished") &&
          <p className="text-sm font-bold" data-testid="guest-score">You {match?.you ?? 0} · {match?.other ?? 0} Friend</p>}
        {(phase === "question" || phase === "reveal") &&
          <p className="text-sm text-[#d9ddcf]">Question {(match?.index ?? 0) + 1} of 10 · {Math.ceil((match?.remaining ?? 0) / 1000)}s</p>}
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>

        {!seat && !discordAuto && <>
          <p className="leading-relaxed text-[#d9ddcf]">Two players, 10 questions. Points for right answers, with a bonus for speed. No account or chat.</p>
          <button className={primary} onClick={() => void enter("create")} disabled={locked}>Create private room</button>
          <form onSubmit={(event: FormEvent) => { event.preventDefault(); void enter("join"); }} className="grid gap-2">
            <label htmlFor="guest-code" className="text-[#d9ddcf]">Have an invite code?</label>
            <input id="guest-code" autoComplete="off" maxLength={36} required className="text-[#171a19]" value={code} onChange={e => setCode(e.target.value)} placeholder="Paste the full room code" />
            <button className={outline} disabled={locked}>Join room</button>
          </form>
        </>}

        {seat && phase === "waiting" && discordAuto && <p role="status" className="text-[#d9ddcf]">When your friend taps Play in this Activity, your duel starts.</p>}
        {seat && phase === "waiting" && !discordAuto && <>
          <p className="text-[#d9ddcf]">{discordPilotKey ? "Send this code to your friend in the same Discord Activity. Keep the Activity open." : "Send this link to one friend and keep this tab open."}</p>
          <label className="text-[#d9ddcf]" htmlFor="guest-invite">{discordPilotKey ? "Private room code" : "Private invite link"}</label>
          <input id="guest-invite" className="text-[#171a19]" readOnly value={invite} onFocus={e => e.currentTarget.select()} />
          <button onClick={async () => {
            try { await navigator.clipboard.writeText(invite); setCopied(true); }
            catch { document.getElementById("guest-invite")?.focus(); }
          }} className={primary}>{discordPilotKey ? (copied ? "Code copied" : "Copy room code") : (copied ? "Link copied" : "Copy invite link")}</button>
          <button className={outline} onClick={clear}>Leave room</button>
        </>}
        {phase === "countdown" && <p className="text-4xl font-bold" data-testid="guest-countdown">{Math.ceil((match?.remaining ?? 0) / 1000)}</p>}

        {(phase === "question" || phase === "reveal") && match?.question &&
          <div className="grid gap-2" aria-label="Answers">
            {match.question.choices.map((choice, index) =>
              <button key={index} type="button" disabled={locked || phase !== "question" || match.selected != null} onClick={() => void pick(index)}
                aria-pressed={match.selected === index}
                className={outline + " text-left disabled:opacity-90 " + (phase === "reveal" && match.answer === index ? "border-[#d7fa52] bg-[#d7fa52]/15" : match.selected === index ? "bg-white/15" : "")}>{choice}</button>)}
          </div>}
        {phase === "reveal" && match?.question && match.answer != null && <p className="text-[#decbff]">Answer: {match.question.choices[match.answer]}</p>}
        {phase === "finished" && discordAuto && <p className="text-[#d9ddcf]">Thanks for playing. To play again, both friends can close and reopen the Activity.</p>}
        {phase === "finished" && !discordAuto && <button className={primary} onClick={clear}>Start another duel</button>}
        {error && <p className="text-sm text-[#ffc4c4]" role="status">{error}</p>}
        {!discordPilotKey && !discordAuto && (!seat || phase === "finished") && <Link href="/" className="mt-2 text-sm underline underline-offset-4">Back to Trivia Clan</Link>}
      </section>
    </main>
  );
}
