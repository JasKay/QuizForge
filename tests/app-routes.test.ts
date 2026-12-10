import test from "node:test";
import assert from "node:assert/strict";
import { authDestination, authLink, routeKind, roundReturn } from "../lib/app-routes";

test("auth return preserves app links and only admits known account pages", () => {
  assert.equal(authDestination("/rooms?code=AB12CD34&watch=1#room"), "/rooms?code=AB12CD34&watch=1#room");
  for (const path of ["https://example.test", "//example.test", "/\\example.test", "/login", "/unrecognised", "/api/auth"]) {
    assert.equal(authDestination(path), "/home", path);
  }
  assert.equal(authLink("/onboarding", "/practice?mode=quick"), "/onboarding?next=%2Fpractice%3Fmode%3Dquick");
  assert.equal(routeKind("/rooms"), "game");
  assert.equal(routeKind("/rooms/unknown"), null);
});

test("round exits resolve to known app screens and keep league origin", () => {
  assert.equal(roundReturn("badges").href, "/badges");
  assert.equal(roundReturn("progress").href, "/mastery");
  assert.equal(roundReturn("league-home").href, "/leagues?from=home");
  for (const from of [null, "constructor", "__proto__", "https://example.test"]) {
    assert.equal(roundReturn(from).href, "/play");
  }
});
