import { randomUUID } from "node:crypto";
import { AppError, apiError, privateHeaders, readAction, requireUser } from "@/lib/server/account";
import { database } from "@/lib/server/db";
import { botDeck } from "@/lib/bot-duel";
import { botDifficulties, duelLength, type BotDifficulty, type DuelState } from "@/lib/duels";
import { duelSchema } from "@/lib/duel-storage";
import { rankedQuestions } from "@/lib/league-questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
let ready: Promise<unknown> | undefined;

function ensureDuelTables() {
  const db = database();
  return ready ||= db.transaction([
    db.query("select pg_advisory_xact_lock(761544213)"),
    db.query("create schema if not exists buzzer"),
    ...duelSchema.map(sql => db.query(sql)),
  ]).catch(error => {
    ready = undefined;
    throw error;
  });
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readAction(request);
    const { action, duel, index, choice, difficulty } = body;
    if (typeof action !== "string" || !["find", "bot", "pulse", "cancel", "answer", "forfeit"].includes(action)) throw new AppError("Choose a challenge action.");
    if (["answer", "forfeit"].includes(action) && (typeof duel !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(duel))) throw new AppError("That challenge is no longer open.", 409);
    if (action === "answer" && (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 3 ||
        typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= duelLength)) throw new AppError("Choose an answer from the current question.");

    if (action === "bot" && !botDifficulties.includes(difficulty as BotDifficulty)) throw new AppError("Choose Easy, Medium or Hard.");
    await ensureDuelTables();
    const id = action === "find" || action === "bot" ? randomUUID() : null;
    const questions = id ? rankedQuestions(id, duelLength) : null;
    const deck = questions && action === "bot" ? botDeck(questions, difficulty as BotDifficulty) : questions;
    const rows = await database().query("select buzzer.live_duel_action($1,$2,$3,$4,$5,$6,$7) as snapshot", [
      user.id, action, id, deck ? JSON.stringify(deck) : null,
      ["answer", "forfeit"].includes(action) ? duel : null, action === "answer" ? index : null, action === "answer" ? choice : null,
    ]);
    return Response.json(rows[0].snapshot as DuelState, { headers: privateHeaders });
  } catch (error) { return apiError(error); }
}
