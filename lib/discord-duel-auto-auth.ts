import { createHmac, timingSafeEqual } from "node:crypto";

const snowflake = /^\d{17,20}$/;
export const validDiscordInstance = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(v);
export type DiscordPilot = { app: string; guild: string; channel: string; users: ReadonlySet<string>; key: string; secret: string; bot: string };
export function autoPilotConfig(): DiscordPilot | null {
  const { DISCORD_DUEL_AUTO_ENABLED, DISCORD_ACTIVITY_CLIENT_ID: app, DISCORD_DUEL_GUILD_ID: guild,
    DISCORD_DUEL_CHANNEL_ID: channel, DISCORD_DUEL_TESTER_IDS, DISCORD_DUEL_SESSION_KEY: key,
    DISCORD_DUEL_CLIENT_SECRET: secret, DISCORD_DUEL_BOT_TOKEN: bot } = process.env;
  if (process.env.GUEST_DUEL_ENABLED === "1" || DISCORD_DUEL_AUTO_ENABLED !== "1" || !app || !guild || !channel || !key || !secret || !bot
    || ![app, guild, channel].every(v => snowflake.test(v)) || !/^[A-Za-z0-9_-]{43,128}$/.test(key)) return null;
  const users = new Set((DISCORD_DUEL_TESTER_IDS || "").split(",").map(i => i.trim()).filter(Boolean));
  if (users.size !== 2 || [...users].some(u => !snowflake.test(u))) return null;
  return { app, guild, channel, users, key, secret, bot };
}
function mac(cfg: DiscordPilot, purpose: string, value: string) {
  return createHmac("sha256", cfg.key).update(purpose + "\0" + value).digest();
}
export function verifyDiscordMembership(cfg: DiscordPilot, instance: string, user: string, data: unknown) {
  if (!validDiscordInstance(instance) || !snowflake.test(user) || !cfg.users.has(user) || !data || typeof data !== "object") return false;
  const d = data as {application_id?: unknown; instance_id?: unknown; location?: {kind?: unknown; channel_id?: unknown; guild_id?: unknown}; users?: unknown};
  return d.application_id === cfg.app && d.instance_id === instance && d.location?.kind === "gc"
    && d.location.guild_id === cfg.guild && d.location.channel_id === cfg.channel
    && Array.isArray(d.users) && d.users.includes(user);
}
export function createSeatSession(cfg: DiscordPilot, instance: string, user: string, now = Date.now()) {
  const r = mac(cfg, "room", cfg.app + ":" + instance).subarray(0, 16);
  r[6] = (r[6] & 15) | 64;
  r[8] = (r[8] & 63) | 128;
  const hex = r.toString("hex");
  const room = [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
  const seat = mac(cfg, "seat", instance + ":" + user).toString("hex");
  const data = Buffer.from(JSON.stringify({room, seat, end: now + 360000})).toString("base64url");
  return data + "." + mac(cfg, "ticket", data).toString("base64url");
}
export function readSeatSession(cfg: DiscordPilot, ticket: unknown, now = Date.now()) {
  if (typeof ticket !== "string" || !/^[A-Za-z0-9_-]{20,300}\.[A-Za-z0-9_-]{43}$/.test(ticket)) return null;
  const [data, signature] = ticket.split(".");
  const sig = Buffer.from(signature, "base64url");
  if (sig.length !== 32 || !timingSafeEqual(mac(cfg, "ticket", data), sig)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as { room:string; seat:string; end:number };
    if (!Number.isSafeInteger(p.end) || p.end <= now || p.end > now + 360000) return null;
    return p;
  } catch { return null; }
}
