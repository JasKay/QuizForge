"use client";

import { useEffect, useState } from "react";

const paths = [
  ["curiosity", "Everyday Play"],
  ["competition", "Competition Prep"],
  ["team", "Teams"],
  ["host", "Host games"],
] as const;
type Mode = typeof paths[number][0];

export function ExperienceSwitcher() {
  const [mode, setMode] = useState<Mode>("curiosity");
  const [saved, setSaved] = useState<{ goal: Mode; focus: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/preferences", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(data => {
        if (controller.signal.aborted) return;
        const goal = paths.find(([id]) => id === data.goal)?.[0] || "curiosity";
        setMode(goal);
        setSaved({ goal, focus: Array.isArray(data.focus) ? data.focus : [] });
      })
      .catch(() => { if (!controller.signal.aborted) setError("Couldn’t load your play mode. Refresh to try again."); });
    return () => controller.abort();
  }, []);

  return (
    <form className="cp-switcher" onSubmit={async event => {
      event.preventDefault();
      if (!saved || busy || mode === saved.goal) return;
      setBusy(true);
      setError("");
      try {
        const response = await fetch("/api/preferences", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ goal: mode, focus: saved.focus }),
        });
        if (!response.ok) throw Error();
        try {
          const local = JSON.parse(localStorage.getItem("buzzer:onboarding:v1") || "null");
          if (local) localStorage.setItem("buzzer:onboarding:v1", JSON.stringify({ ...local, goal: mode, topics: saved.focus }));
        } catch {}
        window.location.assign("/home");
      } catch {
        setError("Couldn’t save your play mode. Try again.");
        setBusy(false);
      }
    }}>
      <label>Play mode
        <select value={mode} disabled={!saved || busy} onChange={event => {
          const selected = paths.find(([id]) => id === event.target.value);
          if (selected) setMode(selected[0]);
        }}>
          {paths.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select>
      </label>
      <button className="bz-primary" type="submit" disabled={!saved || busy || saved.goal === mode}>
        {busy ? "Switching…" : "Switch mode"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
