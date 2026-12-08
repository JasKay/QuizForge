"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { AppPageTitle, AppTrail } from "./compact-app-page";
import type { RoomState } from "@/lib/room-types";
import { RoomArena } from "./room-arena";
import { useExperience } from "./buzzer-shell";
import { authClient } from "@/lib/auth-client";
export function RoomHub() {
  const { data: account } = authClient.useSession();
  const experience = useExperience();
  const casual = experience === "curiosity";
  const [fromHome, setFromHome] = useState(false);
  const router = useRouter(),
    [available, setAvailable] = useState<boolean | null>(null),
    [room, setRoom] = useState<RoomState | null>(null),
    [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [watch, setWatch] = useState(false),
    [tab, setTab] = useState<"join" | "host">("join"),
    [mode, setMode] = useState<"classic" | "hcasc" | "ultimate">("hcasc"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [connected, setConnected] = useState(true);
  const pending = useRef(false);
  useEffect(() => {
    try {
      const fallback = account?.user.name?.slice(0, 32) || "";
      const remembered = localStorage.getItem("qf-room-name");
      setName((current) => current || remembered || fallback);
    } catch {}
  }, [account?.user.name]);
  const accept = useCallback((value: RoomState) => {
    setRoom((old) =>
      !old || old.code !== value.code || value.version >= old.version
        ? value
        : old,
    );
    setConnected(true);
    setCode(value.code);
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search),
      invite = (params.get("code") || "").toUpperCase();
    setCode(invite);
    setFromHome(params.get("from") === "home");
    setWatch(params.get("watch") === "1");
    setTab(params.get("host") === "1" ? "host" : "join");
    const format = params.get("mode");
    setMode(format === "classic" || format === "ultimate" ? format : "hcasc");
    let active = true;
    fetch("/api/rooms?config=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (active) setAvailable(data.available);
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    if (invite && params.get("display") === "1") {
      fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: invite,
          name: "Presentation display",
          watch: true,
        }),
      })
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw Error(data.error || "Could not open the presentation.");
          if (active) accept(data.room);
        })
        .catch((e) => {
          if (active) setError(e instanceof Error ? e.message : "Could not open the presentation.");
        });
    } else if (invite) {
      fetch(`/api/rooms?code=${encodeURIComponent(invite)}`, {
        cache: "no-store",
      })
        .then(async (r) => {
          const data = await r.json();
          if (r.ok && active) accept(data.room);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [accept]);
  useEffect(() => {
    if (!room?.code) return;
    let live = true,
      timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    async function poll() {
      if (document.hidden) {
        timer = setTimeout(poll, 2500);
        return;
      }
      controller = new AbortController();
      try {
        const response = await fetch(`/api/rooms?code=${room!.code}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (!live) return;
        if (response.ok) {
          accept(data.room);
          setError("");
        } else if (
          response.status === 401 ||
          /not found|expired/i.test(data.error || "")
        ) {
          setRoom(null);
          setError(data.error);
        } else setConnected(false);
      } catch {
        if (live) setConnected(false);
      }
      if (live) timer = setTimeout(poll, room?.status === "waiting" ? 2500 : 1500);
    }
    timer = setTimeout(poll, 500);
    const visible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void poll();
      }
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      live = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", visible);
    };
  }, [room?.code, accept]);
  // Server-sent updates are the primary transport. The existing fetch loop
  // remains as a recovery path for browsers or networks that block streams.
  useEffect(() => {
    if (!room?.code || typeof EventSource === "undefined") return;
    const source = new EventSource("/api/rooms/stream?code=" + encodeURIComponent(room.code));
    source.addEventListener("room", (event) => {
      try {
        const value = JSON.parse((event as MessageEvent).data) as RoomState;
        accept(value);
        setConnected(true);
      } catch {}
    });
    source.onerror = () => setConnected(false);
    return () => source.close();
  }, [room?.code, accept]);
  async function send(action: string, extra: Record<string, unknown> = {}) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          code: room?.code || code,
          index: room?.index || 0,
          ...extra,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "Could not update the room. Try again.");
      if (data.left) {
        setRoom(null);
        setCode("");
        router.replace(casual ? (fromHome ? "/home" : "/play") : "/rooms", { scroll: false });
        return;
      }
      accept(data.room);
      if (action === "create" || action === "join") {
        localStorage.setItem("qf-room-name", name);
        localStorage.setItem("qf-last-room", data.room.code);
        router.replace(`/rooms?code=${data.room.code}${fromHome ? "&from=home" : ""}`, { scroll: false });
      }
    } catch (e) {
      setError((e as Error).message);
      if (room)
        try {
          const response = await fetch(`/api/rooms?code=${room.code}`, {
            cache: "no-store",
          });
          if (response.ok) accept((await response.json()).room);
        } catch {
          setConnected(false);
        }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function inviteCode(value: string) {
    try {
      return new URL(value).searchParams.get("code")?.toUpperCase() || "";
    } catch {
      return value.trim().toUpperCase();
    }
  }
  const parsed = inviteCode(code),
    valid = /^[A-F0-9]{8}$/.test(parsed);
  return (
    <div className={room ? "room-hub compact-rooms" : `tc-compact-page tc-room-entry${casual ? " tc-friends-entry" : ""}`}>
      {error && (
        <p className="compact-error" role="alert">
          {error}
        </p>
      )}
      {room ? (
        <RoomArena room={room} send={send} busy={busy} connected={connected} />
      ) : (
        <section aria-label="Challenge">
          {casual && <AppTrail href={fromHome ? "/home" : "/play"}>{fromHome ? "Back to home" : "Back to play"}</AppTrail>}
          <AppPageTitle title="Challenge" description={casual ? undefined : "Join friends with an invite, or host a live match."} />
          <div className="tc-page-switch" role="tablist" aria-label="Join or create"
            onKeyDown={(event) => {
              const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
              if (!keys.includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? "join" : event.key === "End" ? "host" : tab === "join" ? "host" : "join";
              setTab(next);
              setError("");
              document.getElementById("tc-room-" + next)?.focus();
            }}>
            {(["join", "host"] as const).map((value) => <button
              key={value}
              type="button"
              id={"tc-room-" + value}
              role="tab"
              aria-selected={tab === value}
              aria-controls="tc-room-panel"
              tabIndex={tab === value ? 0 : -1}
              onClick={() => { setTab(value); setError(""); }}
            >{value === "join" ? "Join room" : "Create room"}</button>)}
          </div>
          <div role="tabpanel" id="tc-room-panel" aria-labelledby={"tc-room-" + tab}>
          <form
            className="tc-room-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy || available !== true || (tab === "join" && !valid)) return;
              void send(
                tab === "host" ? "create" : "join",
                tab === "host"
                  ? {
                      name: name.trim() || "Host",
                      title: casual ? "Friends match" : "Team room",
                      count: 5,
                      seconds: 30,
                      mode: casual ? "classic" : mode,
                    }
                  : {
                      name:
                        name.trim() ||
                        "Guest " +
                          Math.random().toString(36).slice(2, 5).toUpperCase(),
                      code: parsed,
                      watch,
                    },
              );
            }}
          >
            {tab === "join" && (
              <label>
                Room link or code
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. A1B2C3D4 or an invite link"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={512}
                  autoComplete="off"
                  required
                />
              </label>
            )}
            <label>
              Your name <span className="optional">optional</span>
              <input
                aria-label="Your player name"
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                placeholder="Name shown in the room"
              />
            </label>
            {tab === "join" && (
              <label className="tc-room-watch">
                <input
                  type="checkbox"
                  checked={watch}
                  onChange={(e) => setWatch(e.target.checked)}
                />
                Watch instead of playing
              </label>
            )}
            {tab === "host" && casual && <p className="tc-room-hint">5 questions. Buzz first to answer.</p>}
            {tab === "host" && !casual && (
              <>
                <label>
                  Game format
                  <select
                    value={mode}
                    onChange={(e) =>
                      setMode(e.target.value === "hcasc" ? "hcasc" : e.target.value === "ultimate" ? "ultimate" : "classic")
                    }
                  >
                    <option value="classic">Face-Off Questions</option>
                    <option value="ultimate">Ultimate Challenge</option>
                    <option value="hcasc">Full Game</option>
                  </select>
                </label>
                <p className="tc-room-hint">
                  {mode === "hcasc"
                    ? "Three 4-minute face-off rounds, followed by a 60-second Ultimate Challenge for each team. Invite friends with the room link."
                    : mode === "classic"
                      ? "Practise head-to-head buzzing with friends. First valid buzz wins the answer turn."
                      : "Two teams take turns answering ten themed questions in 60 seconds each. Highest score wins."}
                </p>
              </>
            )}
            <button
              className="tc-page-action"
              disabled={
                busy || available !== true || (tab === "join" && !valid)
              }
            >
              {busy
                ? "Connecting…"
                : tab === "host"
                  ? "Create room"
                  : "Join room"}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
          </div>
          {available === false && (
            <p className="tc-room-hint" role="status">Rooms are unavailable. Try again shortly.</p>
          )}
        </section>
      )}
    </div>
  );
}
