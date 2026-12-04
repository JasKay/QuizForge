import { database } from "@/lib/server/db";
import {
  AppError,
  apiError,
  privateHeaders,
  readAction,
  requireUser,
} from "@/lib/server/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const goals = ["curiosity", "competition", "team", "host"] as const;
type Goal = (typeof goals)[number];

let tableReady: Promise<void> | undefined;
async function ensurePreferencesTable() {
  if (!tableReady) {
    tableReady = (async () => {
      const db = database();
      await db.query("create schema if not exists buzzer");
      await db.query(`
        create table if not exists buzzer.user_preferences (
          user_id text primary key references public.buzzer_user(id) on delete cascade,
          goal text not null check (goal in ('curiosity','competition','team','host')),
          focus text[] not null default '{}',
          updated_at timestamptz not null default now(),
          check (cardinality(focus) <= 3)
        )
      `);
      await db.query("revoke all on buzzer.user_preferences from public");
    })().catch((error) => {
      tableReady = undefined;
      throw error;
    });
  }
  return tableReady;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    await ensurePreferencesTable();
    const rows = await database().query(
      "select goal,focus from buzzer.user_preferences where user_id=$1",
      [user.id],
    );
    return Response.json(rows[0] || { goal: null, focus: [] }, {
      headers: privateHeaders,
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readAction(request);
    if (typeof body.goal !== "string" || !goals.includes(body.goal as Goal))
      throw new AppError("Choose a starting path.");
    if (!Array.isArray(body.focus) || body.focus.length > 3)
      throw new AppError("Choose up to three interests.");
    const focus = body.focus.map((item) => {
      if (typeof item !== "string" || item.trim().length < 1 || item.length > 64)
        throw new AppError("Check your selected interests.");
      return item.trim();
    });
    if (new Set(focus).size !== focus.length)
      throw new AppError("Remove any repeated interests.");

    await ensurePreferencesTable();
    await database().query(
      `insert into buzzer.user_preferences(user_id,goal,focus)
       values($1,$2,$3)
       on conflict(user_id) do update set goal=$2,focus=$3,updated_at=now()`,
      [user.id, body.goal, focus],
    );
    return Response.json({ ok: true }, { headers: privateHeaders });
  } catch (error) {
    return apiError(error);
  }
}
