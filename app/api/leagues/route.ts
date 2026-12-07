import { randomBytes } from "node:crypto";
import { AppError, apiError, privateHeaders, readAction, requireUser } from "@/lib/server/account";
import { database } from "@/lib/server/db";
import { leagueClock, leagueTier, leagueTiers, rankedPointsPerAnswer, rankedQuestionCount, type LeagueSnapshot, type LeagueStanding } from "@/lib/leagues";
import { leagueBoard, leagueJoin, leagueLeave, leagueRecord, leagueSchema } from "@/lib/league-storage";
import { publicQuestions, rankedQuestions, type PrivateRankedQuestion } from "@/lib/league-questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
let ready: Promise<unknown> | undefined;
function ensureLeagueTables() {
  const db = database();
  // Serialize cold starts; this transaction makes only additive, idempotent changes.
  return ready ||= db.transaction([
    db.query("select pg_advisory_xact_lock(761544213)"),
    db.query("create schema if not exists buzzer"),
    ...leagueSchema.map(sql => db.query(sql)),
  ]).catch(error => {
    ready = undefined;
    throw error;
  });
}

type Clock = ReturnType<typeof leagueClock>;
const json = (value: unknown) => Response.json(value, { headers: privateHeaders });

async function member(user: string) {
  const [row] = await database().query("select alias,listed from buzzer.league_players where user_id=$1", [user]);
  return row as { alias: string; listed: boolean } | undefined;
}

async function snapshot(user: string, clock: Clock): Promise<LeagueSnapshot> {
  const db = database();
  const player = await member(user);
  const base = { member: false, alias: null, tier: "Bronze", points: 0, rank: null, count: 0, standings: [], resetAt: clock.resetAt, today: null } as const;
  if (!player?.listed) return { ...base, standings: [] };
  const [board, today] = await Promise.all([
    db.query(leagueBoard, [clock.monday, user, leagueTiers[1].points, leagueTiers[2].points, leagueTiers[3].points, clock.day, rankedPointsPerAnswer]),
    db.query("select correct from buzzer.league_scores where user_id=$1 and day=$2::date", [user, clock.day]),
  ]);
  const rows = board as (LeagueStanding & { count: number })[];
  const self = rows.find(row => row.self);
  return {
    member: true, alias: player.alias, tier: leagueTier(self?.points ?? 0).name,
    points: self?.points ?? 0, rank: self?.rank ?? null, count: rows[0]?.count ?? 0,
    standings: rows.map(({ alias, rank, points, self }) => ({ alias, rank, points, self })),
    resetAt: clock.resetAt,
    today: today[0] ? { correct: Number(today[0].correct), points: Number(today[0].correct) * rankedPointsPerAnswer } : null,
  };
}

async function fetchDay(day: string, create = false) {
  const db = database();
  const fetch = () => db.query("select questions from buzzer.league_days where day=$1::date", [day]);
  const [row] = await fetch();
  if (row) return row.questions as PrivateRankedQuestion[];
  if (!create) throw new AppError("Open today’s round before submitting.", 409);
  await db.query("insert into buzzer.league_days(day,questions) values ($1::date,$2::jsonb) on conflict(day) do nothing",
    [day, JSON.stringify(rankedQuestions(day))]);
  const [saved] = await fetch();
  return saved.questions as PrivateRankedQuestion[];
}

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    await ensureLeagueTables();
    return json(await snapshot(user.id, leagueClock()));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await readAction(request);
    if (!["join", "leave", "start", "submit"].includes(body.action as string))
      throw new AppError("Choose a league action.");
    await ensureLeagueTables();
    const db = database(), clock = leagueClock();
    if (body.action === "join") {
      await db.query(leagueJoin, [user.id, "Player " + randomBytes(5).toString("hex").toUpperCase()]);
      return json(await snapshot(user.id, clock));
    }
    if (body.action === "leave") {
      await db.query(leagueLeave, [user.id]);
      return json(await snapshot(user.id, clock));
    }
    if (!(await member(user.id))?.listed) throw new AppError("Join the league before playing a ranked round.", 403);
    if (body.action === "start") {
      const state = await snapshot(user.id, clock);
      if (state.today || !state.member) return json({ state });
      return json({ round: { day: clock.day, questions: publicQuestions(await fetchDay(clock.day, true)) } });
    }
    if (body.day !== clock.day) throw new AppError("That round has ended. Open today’s round to play.", 409);
    if (!Array.isArray(body.picks) || body.picks.length !== rankedQuestionCount ||
        body.picks.some(pick => !Number.isInteger(pick) || pick < 0 || pick > 3))
      throw new AppError("Choose one answer for each question.");
    const picks = body.picks as number[], round = await fetchDay(clock.day);
    const correct = round.reduce((total, q, i) => total + Number(q.answerIndex === picks[i]), 0);
    await db.query(leagueRecord, [user.id, clock.day, correct]);
    return json(await snapshot(user.id, clock));
  } catch (error) {
    return apiError(error);
  }
}
