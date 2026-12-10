import assert from "node:assert/strict";
import test from "node:test";
import { remainingHearts, quickRoundSize, soloRoundSize } from "../lib/solo-round";

test("solo hearts only decrease on a miss and refill per round", () => {
  assert.equal(remainingHearts(soloRoundSize, 0, 0), 5);
  assert.equal(remainingHearts(soloRoundSize, 2, 2), 5);
  assert.equal(remainingHearts(soloRoundSize, 3, 2), 4);
  assert.equal(remainingHearts(soloRoundSize, 5, 0), 0);
  assert.equal(remainingHearts(quickRoundSize, 1, 0), 9);
  assert.equal(remainingHearts(soloRoundSize, 0, 0), 5);
});
