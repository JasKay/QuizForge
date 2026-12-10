import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { duelSchema } from "../lib/duel-storage";
import { rankedQuestions } from "../lib/league-questions";

test("two queued players get one timed ten-question duel, with server-only scoring", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema buzzer; create table public.buzzer_user(id text primary key); insert into public.buzzer_user values ('a'),('b'),('c'),('d');");
    for (const statement of duelSchema) await db.exec(statement);
    const stack = rankedQuestions("integration-test", 10);
    assert.equal(new Set(stack.map(q => q.prompt)).size, 10);
    const action = async (user: string, operation: string, match?: string, index?: number, pick?: number) => {
      const rows = await db.query<{ s: any }>("select buzzer.live_duel_action($1,$2,$3,$4,$5,$6,$7) s", [
        user, operation, operation === "find" ? randomUUID() : null,
        operation === "find" ? JSON.stringify(stack) : null,
        match ?? null, index ?? null, pick ?? null,
      ]);
      return rows.rows[0].s;
    };
    assert.equal((await action("c", "find")).state, "searching");
    await db.exec("update buzzer.live_duel_queue set heartbeat=clock_timestamp()-interval '20 seconds' where user_id='c'");
    assert.equal((await action("a", "find")).state, "searching");
    assert.equal((await action("a", "find")).state, "searching");
    const ready = await action("b", "find");
    const id = ready.duel;
    assert.equal(ready.state, "ready");
    assert.equal(ready.question, null);
    assert.equal((await action("a", "pulse")).duel, id);
    assert.equal((await action("c", "answer", id, 0, 1)).state, "idle");
    assert.equal((await action("a", "answer", id, 0, stack[0].answerIndex)).selected, null);

    const playable = () => db.exec("update buzzer.live_duels set opens=clock_timestamp()-interval '1 second', reveal=clock_timestamp()+interval '9 seconds' where finished is null");
    const advance = () => db.exec("update buzzer.live_duels set reveal=clock_timestamp()-interval '2100 milliseconds' where finished is null");
    await playable();
    for (let index = 0; index < 10; index++) {
      const first = await action("a", "pulse");
      assert.equal(first.index, index);
      assert.equal(first.state, "question");
      assert.equal(first.question.prompt, stack[index].prompt);
      assert.equal(first.question.answerIndex, undefined);
      assert.equal(first.answer, null);
      assert.deepEqual((await action("b", "pulse")).question, first.question);
      const locked = await action("a", "answer", id, index, stack[index].answerIndex);
      assert.equal(locked.state, "question");
      assert.equal(locked.answer, null);
      assert.equal(locked.earned, null);
      assert.equal(locked.selected, stack[index].answerIndex);
      assert.equal(locked.player.points, first.player.points);
      assert.equal((await action("a", "answer", id, index, (stack[index].answerIndex+1)%4)).selected, locked.selected);
      await db.exec("update buzzer.live_duels set opens=opens-interval '3 seconds' where finished is null");
      const reveal = await action("b", "answer", id, index, index === 0 ? stack[index].answerIndex : (stack[index].answerIndex+1)%4);
      assert.equal(reveal.state, "reveal");
      assert.equal(reveal.answer, stack[index].answerIndex);
      assert.ok(reveal.opponent.points > reveal.player.points);
      if (index > 0) assert.equal(reveal.earned, 0);
      await advance();
      const next = await action("a", "pulse");
      if (index === 9) {
        assert.equal(next.state, "finished");
        assert.equal(next.outcome, "win");
        assert.equal(next.player.correct, 10);
        assert.equal((await action("b", "pulse")).outcome, "loss");
      } else {
        assert.equal(next.index, index + 1);
        assert.equal(next.state, "question");
        await playable();
      }
    }
    assert.equal((await action("a", "find")).state, "searching");
    assert.equal((await action("a", "cancel")).state, "idle");
    assert.equal((await action("c", "find")).state, "searching");
    const d = await action("d", "find");
    assert.equal((await action("c", "forfeit", d.duel)).outcome, "loss");
    assert.equal((await action("d", "pulse")).outcome, "win");
  } finally { await db.close(); }
});
