import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { leagueClock, leagueTier, leagueTiers, rankedPointsPerAnswer, type LeagueStanding } from "../lib/leagues";
import { publicQuestions, rankedQuestions } from "../lib/league-questions";
import { leagueBoard, leagueJoin, leagueLeave, leagueRecord, leagueSchema } from "../lib/league-storage";

test("the same five reviewed questions are selected for a UTC day without exposing answers", () => {
  for (const day of ["2026-12-06", "2026-12-07", "2026-12-08", "2027-01-01"]) {
    const questions = rankedQuestions(day);
    assert.deepEqual(questions, rankedQuestions(day));
    assert.equal(new Set(questions.map(q => q.prompt)).size, 5);
    assert.ok(questions.every(q => new Set(q.choices).size === 4 && q.answerIndex >= 0));
    assert.ok(publicQuestions(questions).every(q => !Object.hasOwn(q, "answerIndex")));
  }
  assert.notDeepEqual(rankedQuestions("2026-12-06"), rankedQuestions("2026-12-07"));
});

test("points divide players into tiers, with an exact Monday UTC rollover", () => {
  assert.deepEqual(leagueClock(new Date("2026-12-06T23:59:59Z")), {
    day: "2026-12-06", monday: "2026-11-30", resetAt: "2026-12-07T00:00:00.000Z",
  });
  assert.equal(leagueClock(new Date("2026-12-07T00:00:00Z")).monday, "2026-12-07");
  assert.equal(leagueTier(799).name, "Bronze");
  for (const tier of leagueTiers) assert.equal(leagueTier(tier.points).name, tier.name);
});

test("Postgres ranks only opted-in players in the same league and counts each day once", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema buzzer; create table public.buzzer_user(id text primary key); insert into public.buzzer_user values ('a'),('b'),('c'),('d'),('e')");
    for (const sql of leagueSchema) await db.exec(sql);
    for (const sql of leagueSchema) await db.exec(sql);
    for (const id of ["a", "b", "c", "d"]) await db.query(leagueJoin, [id, "Player " + id]);
    for (const day of ["2026-12-06", "2026-12-07", "2026-12-08"]) {
      await db.query("insert into buzzer.league_days values ($1, $2)", [day, JSON.stringify(rankedQuestions(day))]);
    }
    for (const input of [
      ["a", "2026-12-07", 4], ["a", "2026-12-07", 5], // Cannot replace or add to a submitted day.
      ["b", "2026-12-07", 4],
      ["c", "2026-12-07", 4], ["c", "2026-12-08", 4], // Silver; not in Bronze table.
      ["d", "2026-12-07", 5], ["e", "2026-12-07", 5], // d will opt out, e never opted in.
      ["a", "2026-12-06", 5], // Last week is excluded.
    ]) await db.query(leagueRecord, input);
    await db.query(leagueLeave, ["d"]);
    const get = (id: string) => db.query<LeagueStanding & { count: number }>(leagueBoard, ["2026-12-07", id, 800, 1800, 2800, "2026-12-08", rankedPointsPerAnswer]);
    assert.deepEqual((await get("a")).rows, [
      { alias: "Player a", points: 400, rank: 1, count: 2, self: true },
      { alias: "Player b", points: 400, rank: 1, count: 2, self: false },
    ]);
    assert.deepEqual((await get("c")).rows, [{ alias: "Player c", points: 800, rank: 1, count: 1, self: true }]);
    await db.query(leagueJoin, ["d", "New alias is ignored"]);
    assert.deepEqual((await get("d")).rows.map(row => row.alias), ["Player d", "Player a", "Player b"]);
  } finally {
    await db.close();
  }
});
