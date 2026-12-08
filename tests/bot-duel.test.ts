import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { duelSchema } from "../lib/duel-storage";
import { botDeck } from "../lib/bot-duel";
import { rankedQuestions } from "../lib/league-questions";

test("CPU decks have different accuracy and speed profiles, and a CPU plays the whole match on server time", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema buzzer; create table public.buzzer_user(id text primary key); insert into public.buzzer_user values ('a'),('b');");
    for (const statement of duelSchema) await db.exec(statement);
    const questions = rankedQuestions("cpu-test", 10);
    const easy = botDeck(questions, "easy");
    const medium = botDeck(questions, "medium");
    const hard = botDeck(questions, "hard");
    const actualCorrect = (deck: typeof easy) => deck.bot.moves.filter((move, index) => move.pick === questions[index].answerIndex).length;
    assert.deepEqual([easy, medium, hard].map(actualCorrect), [4,7,9]);
    assert.ok(easy.bot.moves.every(move => move.delay >= 4400));
    assert.ok(hard.bot.moves.every(move => move.delay <= 3400));

    const action = async (user: string, operation: string, match?: string, index?: number, pick?: number) => {
      const rows = await db.query<{ s: any }>("select buzzer.live_duel_action($1,$2,$3,$4,$5,$6,$7) s", [
        user, operation, ["bot","find"].includes(operation) ? randomUUID() : null,
        operation === "bot" ? JSON.stringify(hard) : operation === "find" ? JSON.stringify(questions) : null,
        match ?? null, index ?? null, pick ?? null,
      ]);
      return rows.rows[0].s;
    };
    assert.equal((await action("a", "find")).state, "searching");
    const ready = await action("a", "bot");
    assert.equal(ready.state, "ready");
    assert.equal(ready.opponent.cpu, "hard");
    assert.equal(ready.opponent.name, hard.bot.name);
    assert.equal(ready.bot, undefined);
    assert.equal((await action("b", "find")).state, "searching"); // CPU choice withdrew a from the human queue.
    await action("b", "cancel");

    for (let index=0;index<10;index++) {
      await db.exec("update buzzer.live_duels set opens=clock_timestamp()-interval '100 milliseconds',reveal=clock_timestamp()+interval '9900 milliseconds'");
      const submitted = await action("a","answer",ready.duel,index,questions[index].answerIndex);
      assert.equal(submitted.state,"question");
      assert.equal(submitted.opponent.locked,false);
      await db.query("update buzzer.live_duels set opens=clock_timestamp()-($1::int * interval '1 millisecond'),reveal=clock_timestamp()+((10000-$1::int) * interval '1 millisecond')", [hard.bot.moves[index].delay+130]);
      const reveal = await action("a","pulse");
      assert.equal(reveal.state,"reveal");
      assert.equal(reveal.opponent.locked,true);
      assert.equal(reveal.answer,questions[index].answerIndex);
      assert.equal(reveal.question.answerIndex,undefined);
      await db.exec("update buzzer.live_duels set reveal=clock_timestamp()-interval '2100 milliseconds'");
      const next = await action("a","pulse");
      if (index===9) {
        assert.equal(next.state,"finished");
        assert.equal(next.outcome,"win");
        assert.equal(next.opponent.correct,9);
      } else assert.equal(next.index,index+1);
    }
    await action("a","find");
    const human = await action("b","find");
    const lateCPU = await action("a","bot");
    assert.equal(lateCPU.duel,human.duel);
    assert.equal(lateCPU.opponent.cpu,null);
  } finally { await db.close(); }
});
