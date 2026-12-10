import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { guestDuelSchema } from "../lib/guest-duel-storage";

const room = "00000000-0000-4000-8000-000000000001";
const first = "a".repeat(64), second = "b".repeat(64), outsider = "c".repeat(64);
const deck = Array.from({length: 10}, (_, i) => ({
  prompt: "Q" + i, choices: ["A","B","C","D"], subject: "General", answerIndex: i % 4,
}));

test("seats share a server clock and deck, not tokens or unrevealed answers", async () => {
  const db = new PGlite();
  try {
    await db.exec("create schema buzzer");
    for (const sql of guestDuelSchema) await db.exec(sql);
    async function act(secret: string, command: string, index: number | null = null, answer: number | null = null) {
      const result = await db.query<{ snapshot: Record<string, unknown> }>(
        "select buzzer.guest_duel_action($1,$2,$3,$4,$5,$6) as snapshot",
        [room, secret, command, command === "create" ? JSON.stringify(deck) : null, index, answer],
      );
      return result.rows[0].snapshot;
    }
    async function elapsed(seconds: number) {
      await db.query("update buzzer.guest_duel_rooms set opens=clock_timestamp()-$1::int*interval '1 second' where id=$2", [seconds,room]);
    }

    assert.equal((await act(first, "create")).state,"waiting");
    assert.equal((await act(outsider, "pulse")).state,"missing");
    assert.equal((await act(first, "join")).state,"full");
    assert.equal((await act(second, "join")).state,"countdown");
    assert.equal((await act(outsider, "join")).state,"full");
    assert.equal((await act(first, "pulse")).state,"countdown");
    assert.equal((await act(first, "answer",0,0)).state,"late");
    await elapsed(1);
    const [a,b] = await Promise.all([act(first,"pulse"),act(second,"pulse")]);
    assert.equal(a.state, "question");
    assert.deepEqual(a.question, b.question);
    assert.deepEqual(a.question, { prompt: "Q0", choices: ["A", "B", "C", "D"], subject: "General" });
    assert.equal(a.answer, null);
    assert.equal((await act(first, "answer",1,0)).state, "late");
    const locked = await act(first, "answer",0,0);
    assert.equal(locked.selected, 0);
    assert.equal(locked.you, 0);
    assert.equal((await act(first,"answer",0,1)).selected, 0);
    assert.equal((await act(second,"pulse")).other,0);
    await elapsed(11);
    await act(second, "answer",0,0);
    await elapsed(13);
    const reveal = await act(first,"pulse");
    assert.equal(reveal.state,"reveal");
    assert.equal(reveal.answer,0);
    assert.ok(Number(reveal.you) > Number(reveal.other));
    assert.equal((await act(second,"answer",0,0)).state,"late");

    for (let i=1; i<10; i++) {
      await elapsed(i*15 + 1);
      const question = await act(second, "pulse");
      assert.equal(question.index,i);
      assert.equal((question.question as typeof deck[number]).prompt,"Q"+i);
      await act(first,"answer",i,i%4);
      await act(second,"answer",i,(i+1)%4);
    }
    await elapsed(151);
    const [host, guest] = await Promise.all([act(first,"pulse"),act(second,"pulse")]);
    assert.equal(host.state,"finished");
    assert.equal(guest.state,"finished");
    assert.equal(host.you,guest.other);
    assert.equal(host.other,guest.you);
    assert.ok(Number(host.you) >= 1400 && Number(host.you) <= 1500);
    assert.ok(Number(host.other) >= 100 && Number(host.other) <= 105);
    assert.equal(host.question,null);
    await db.query("update buzzer.guest_duel_rooms set expires=clock_timestamp()-interval '1 second' where id=$1",[room]);
    assert.equal((await act(first,"pulse")).state,"missing");
    assert.equal((await act(second,"join")).state,"missing");
  } finally { await db.close(); }
});
