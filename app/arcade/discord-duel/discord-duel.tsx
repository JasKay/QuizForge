"use client";

import { useEffect, useState } from "react";
import GuestDuel, { type Snapshot } from "../guest-duel/guest-duel";

type SDK = { instanceId: string; commands: { authorize(options:{client_id:string;response_type:"code";state:string;prompt:"none";scope:["identify"]}):Promise<{code:string}> }; ready(): Promise<void>; close(code: number, message: string): void };
type SDKClass = new (clientId: string) => SDK;
type DiscordWindow = Window & { TriviaDiscordSDK?: SDKClass };
let library: Promise<SDKClass> | undefined;
function loadSdk() {
  const scope = window as DiscordWindow;
  return library ??= new Promise<SDKClass>((resolve, reject) => {
    if (scope.TriviaDiscordSDK) { resolve(scope.TriviaDiscordSDK); return; }
    const loader = document.createElement("script");
    loader.src = "/discord-activity-sdk.js";
    loader.onload = () => scope.TriviaDiscordSDK ? resolve(scope.TriviaDiscordSDK) : reject(Error());
    loader.onerror = reject;
    document.head.append(loader);
  }).catch((e) => { library = undefined; throw e; });
}

export default function DiscordDuel({ clientId, auto = false }: { clientId: string; auto?:boolean }) {
  const [status, setStatus] = useState("Connecting to Discord…");
  const [ready, setReady] = useState(false);
  const [activity, setActivity] = useState<SDK>();
  const [duel, setDuel] = useState<{ticket:string;snapshot:Snapshot}>();
  const [entry, setEntry] = useState("");
  const [authorizedKey, setAuthorizedKey] = useState("");
  useEffect(() => {
    if (window.parent === window || location.origin !== "https://" + clientId + ".discordsays.com") {
      setStatus("Open Trivia Clan from Discord’s Activity Launcher.");
      return;
    }
    let disposed = false;
    let sdk: SDK | undefined;
    const timer = window.setTimeout(() => {
      if (!disposed) setStatus("Discord didn’t respond. Close the Activity and open it again.");
    }, 8000);
    loadSdk().then(async (DiscordSDK) => {
      if (disposed) return;
      sdk = new DiscordSDK(clientId);
      await sdk.ready();
      if (!disposed) { clearTimeout(timer); setActivity(sdk); setReady(true); }
    }).catch(() => {
      clearTimeout(timer);
      if (!disposed) setStatus("Couldn’t start Discord’s Activity. Close it and try again.");
    });
    return () => { disposed = true; clearTimeout(timer); sdk?.close(1000, "Activity closed"); };
  }, [clientId]);

  const [checking, setChecking] = useState(false);
  async function play() {
    if (!activity || checking) return;
    setChecking(true);
    setStatus("Verifying this Discord Activity…");
    try {
      const state=crypto.randomUUID();
      const {code}=await activity.commands.authorize({client_id:clientId,response_type:"code",state,prompt:"none",scope:["identify"]});
      const response=await fetch("/api/discord-duel",{
        method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",cache:"no-store",
        body:JSON.stringify({action:"enter",code,instance:activity.instanceId}),signal:AbortSignal.timeout(15000),
      });
      const body=await response.json();
      if(!response.ok) setStatus(body.error || "Couldn’t join. Try again.");
      else setDuel({ticket:body.ticket,snapshot:body.snapshot});
    } catch {setStatus("Discord couldn’t confirm this session. Try Play again.");}
    finally {setChecking(false);}
  }
  if (duel) return <GuestDuel discordAuto={duel} />;
  if (ready && authorizedKey) return <GuestDuel discordPilotKey={authorizedKey} />;
  return <main className="min-h-dvh bg-[#171a19] p-6 text-[#f7f5ee]">
    <section className="mx-auto grid max-w-sm gap-4">
      <p className="text-sm font-bold text-[#decbff]">Trivia Clan · Discord Activity</p>
      <h1 className="text-3xl font-extrabold">Friend Duel</h1>
      {ready && auto ? <button disabled={checking} onClick={()=>void play()} className="min-h-11 rounded-xl bg-[#d7fa52] px-4 font-bold text-black">Play Friend Duel</button> : ready ? <form className="grid gap-3" onSubmit={async event => {
        event.preventDefault();
        if (checking) return;
        const key = entry.trim();
        setChecking(true);
        setStatus("Checking access…");
        try {
          const response = await fetch("/api/guest-duel", {
            method: "POST", headers: { "Content-Type": "application/json", "X-Trivia-Discord-Pilot": key },
            body: JSON.stringify({action: "pilot-check"}), credentials:"omit", cache:"no-store",
            signal: AbortSignal.timeout(8000),
          });
          if (response.ok) { setAuthorizedKey(key); setEntry(""); }
          else setStatus("Check the private pilot key and try again.");
        } catch { setStatus("Couldn’t reach the private pilot. Try again."); }
        finally { setChecking(false); }
      }}>
        <label htmlFor="discord-duel-key">Private pilot key</label>
        <input id="discord-duel-key" autoComplete="off" type="password" required minLength={32} maxLength={128}
          value={entry} onChange={event => setEntry(event.target.value)}
          className="min-h-11 rounded-xl border border-[#858e7f] bg-[#202422] px-3 text-white" />
        <button disabled={checking} className="min-h-11 rounded-xl bg-[#d7fa52] px-4 font-bold text-black">Enter pilot</button>
      </form> : null}
      <p className="text-sm" role="status">{ready && status === "Connecting to Discord…" ? (auto ? "Play 10 questions with a friend right here in Discord." : "For invited testers only.") : status}</p>
    </section>
  </main>;
}
