"use strict";
(function init(root) {
  const ROUND_SIZE = 10;
  const DAY_MS = 86400000;
  const MAX_AGE = 6;
  function utcDay(now = new Date()) { return now.toISOString().slice(0, 10); }
  function pickDay(param, now = new Date()) {
    const today = utcDay(now);
    if (typeof param !== "string" || !/^d\d{4}-\d{2}-\d{2}$/.test(param)) return today;
    const key = param.slice(1);
    const timestamp = Date.parse(key + "T00:00:00.000Z");
    if (!Number.isFinite(timestamp) || utcDay(new Date(timestamp)) !== key) return today;
    const days = (Date.parse(today + "T00:00:00.000Z") - timestamp) / DAY_MS;
    return days >= 0 && days <= MAX_AGE ? key : today;
  }
  function randomFor(day) {
    let x = 2166136261;
    for (const ch of "trivia-clan-telegram-v1/" + day) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
    return () => {
      x = (x + 1831565813) | 0;
      let t = Math.imul(x ^ x >>> 15, x | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(items, random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function roundFor(bank, day) {
    const random = randomFor(day);
    const categories = new Map();
    for (const q of bank) {
      if (!categories.has(q.category)) categories.set(q.category, []);
      categories.get(q.category).push(q);
    }
    const pools = shuffle([...categories.values()], random).map(qs => shuffle(qs, random));
    const round = [];
    while (round.length < ROUND_SIZE && pools.some(pool => pool.length > 0)) {
      for (const pool of pools) {
        if (round.length === ROUND_SIZE) break;
        if (pool.length) round.push(pool.pop());
      }
    }
    return round.map(q => ({ ...q, choices: shuffle(q.choices, random) }));
  }
  function scoreShare(username, day, score) {
    const date = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(day + "T00:00:00Z") : null;
    if (typeof username !== "string" || !/^[a-z][a-z0-9_]{2,28}bot$/i.test(username) ||
        !date || !Number.isFinite(date.getTime()) || utcDay(date) !== day ||
        !Number.isInteger(score) || score < 0 || score > ROUND_SIZE) return null;
    const launch = new URL("https://t.me/" + username);
    launch.searchParams.set("startapp", "d" + day);
    const share = new URL("https://t.me/share/url");
    share.searchParams.set("url", launch.href);
    share.searchParams.set("text", "I got " + score + "/" + ROUND_SIZE + " on Trivia Clan Daily (" + day + " UTC). Can you beat it?");
    return share.href;
  }
  const api = { utcDay, pickDay, roundFor, scoreShare, ROUND_SIZE };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TriviaClanDaily = Object.freeze(api);
})(typeof globalThis === "undefined" ? this : globalThis);
