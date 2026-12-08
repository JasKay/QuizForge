import assert from "node:assert/strict";
import test from "node:test";
import { badgeCollection } from "../lib/everyday-badges";
import { everydayTopics } from "../lib/everyday-topics";
import { masteryProfile } from "../lib/mastery";
import { questions } from "../lib/questions";

test("42 unique badges keep the original unlocks and point an empty account to First Move", () => {
  const badges = badgeCollection(masteryProfile([]));
  const all = [...badges.general, ...badges.topics.flatMap(topic => topic.medals)];
  assert.equal(all.length, 42);
  assert.equal(new Set(all.map(badge => badge.id)).size, 42);
  assert.equal(badges.unlocked, 0);
  assert.equal(badges.next?.title, "First Move");
  assert.deepEqual(badges.general.slice(0,6).map(b=>b.target), [1,10,3,100,50,500]);
});

test("topic medals require distinct answers and stay earned as recall changes", () => {
  const now = Date.now();
  const bank = questions.filter(q=>q.subject==="Music").slice(0,25);
  const events = bank.map((q,i) => ({id:String(i),questionId:q.id,at:now,correct:i%2===0,source:"play" as const}));
  const medals = (input: typeof events, time = now) => badgeCollection(masteryProfile(input,time)).topics.find(topic=>topic.label==="Music")!.medals;
  assert.deepEqual(medals(Array.from({length:25},(_,i)=>({...events[0],id:"repeat-"+i}))).map(b=>b.earned), [false,false,false]);
  assert.deepEqual(medals(events.slice(0,5)).map(b=>b.earned), [true,false,false]);
  assert.deepEqual(medals(events.slice(0,15)).map(b=>b.earned), [true,true,false]);
  assert.deepEqual(medals(events,now+365*86400000).map(b=>b.earned), [true,true,true]);
  assert.ok(everydayTopics.every(topic=>questions.filter(q=>q.subject===topic.subject).length>=25));
});
