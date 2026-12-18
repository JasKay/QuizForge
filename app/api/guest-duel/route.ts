import { createHash, randomBytes, randomUUID } from "node:crypto";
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

export async function POST(request: Request) {
  if (process.env.GUEST_DUEL_ENABLED !== "1") return json({ error: "Guest duels are not available here yet." }, 404);
  try {
    const { action, room, token, turn, choice } = await readAction(request);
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
