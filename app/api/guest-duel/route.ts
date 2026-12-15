import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { AppError, apiError, privateHeaders, readAction } from "@/lib/server/account";
import { database } from "@/lib/server/db";
import { guestDuelSchema } from "@/lib/guest-duel-storage";
import { rankedQuestions } from "@/lib/league-questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const isRoom = (value: unknown): value is string => typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const isToken = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{48}$/.test(value);
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: privateHeaders });
const shortTurn = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;

let schemaReady: Promise<unknown> | undefined;
function ensureTables() {
  const db = database();
  return schemaReady ||= db.transaction([
    db.query("select pg_advisory_xact_lock(761544213)"),
    db.query("create schema if not exists buzzer"),
    ...guestDuelSchema.map(sql => db.query(sql)),
  ]).catch(error => {
    schemaReady = undefined;
    throw error;
  });
}

function canUseDiscordPilot(request: Request, pilot: string) {
  const id = process.env.DISCORD_ACTIVITY_CLIENT_ID;
  const key = process.env.DISCORD_DUEL_PILOT_KEY;
  if (!id || !/^\d{17,20}$/.test(id) || !key || !/^[a-zA-Z0-9_-]{32,128}$/.test(key)) return false;
  if (process.env.DISCORD_DUEL_AUTO_ENABLED === "1" || process.env.DISCORD_DUEL_ENABLED !== "1" || request.headers.get("origin") !== "https://" + id + ".discordsays.com")
    return false;
  return /^[a-zA-Z0-9_-]{32,128}$/.test(pilot) &&
    timingSafeEqual(createHash("sha256").update(pilot).digest(), createHash("sha256").update(key).digest());
}

async function readDiscordAction(request: Request) {
  if ((request.headers.get("content-type") ?? "").split(";")[0].trim() !== "application/json")
    throw new AppError("Send a JSON room action.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("Send a JSON room action.");
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      void reader.cancel().catch(() => undefined);
      throw new AppError("Room action is too large.", 413);
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    const value = JSON.parse(body + decoder.decode());
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error();
    return value as Record<string, unknown>;
  } catch { throw new AppError("Send a JSON room action."); }
}

export async function POST(request: Request) {
  const pilot = request.headers.get("x-trivia-discord-pilot");
  if (pilot === null && process.env.GUEST_DUEL_ENABLED !== "1")
    return json({ error: "Guest duels are not available here yet." }, 404);
  if (pilot !== null && !canUseDiscordPilot(request, pilot))
    return json({ error: "Check the private pilot key and open the Discord Activity again." }, 403);
  try {
    const { action, room, token, turn, choice } = pilot === null ? await readAction(request) : await readDiscordAction(request);
    if (action === "pilot-check" && pilot !== null) return json({ ready: true });
    if (action !== "create" && action !== "join" && action !== "pulse" && action !== "answer")
      throw new AppError("Choose a valid room action.");
    if (action !== "create" && !isRoom(room)) throw new AppError("Enter the full invite code.");
    if ((action === "pulse" || action === "answer") && !isToken(token))
      throw new AppError("This seat is unavailable.", 404);
    if (action === "answer" && (!shortTurn(turn, 9) || !shortTurn(choice, 3)))
      throw new AppError("Choose an answer on the current question.");

    const id = action === "create" ? randomUUID() : room as string;
    const newSeat = action === "create" || action === "join";
    const seatToken = newSeat ? randomBytes(24).toString("hex") : token as string;
    const key = createHash("sha256").update(seatToken).digest("hex");
    await ensureTables();
    const [row] = await database().query(
      "select buzzer.guest_duel_action($1,$2,$3,$4,$5,$6) as snapshot",
      [id, key, action, action === "create" ? JSON.stringify(rankedQuestions(id, 10)) : null,
        action === "answer" ? turn : null, action === "answer" ? choice : null],
    );
    const snapshot = row.snapshot as { state: string };
    if (snapshot.state === "invalid" || snapshot.state === "missing")
      return json({ error: "This room or seat is no longer available." }, 404);
    if (snapshot.state === "busy") return json({ error: "Guest rooms are busy. Try again shortly." }, 503);
    if (snapshot.state === "full") return json({ error: "Both seats are already taken." }, 409);
    if (snapshot.state === "late") return json({ error: "That question closed before the answer arrived." }, 409);
    return json({ snapshot, ...(newSeat ? { room: id, token: seatToken } : {}) });
  } catch (error) {
    return apiError(error);
  }
}
