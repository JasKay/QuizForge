"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { stageBuild, VIDEO_SDK } = require("./build-youtube-playables.cjs");
const root = path.resolve(__dirname, "..");
const staged = stageBuild(file => fs.readFileSync(path.join(root, file), "utf8"));

test("separate YouTube package loads only official SDK and bundled files", () => {
  const scripts = [...staged["index.html"].matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(scripts, [VIDEO_SDK, "./youtube-adapter.js", "./questions.js", "./game.js"]);
  assert.ok(!staged["index.html"].includes("quit-button"));
  assert.ok(!staged["game.js"].includes("quit-button"));
  assert.ok(staged["index.html"].includes("this session only"));
  assert.throws(() => stageBuild(file => fs.readFileSync(path.join(root, file), "utf8") +
    (file.endsWith("/game.js") ? '\nfetch("https://example.invalid");' : "")), /package-local/);
});

function mockDom() {
  let activeElement;
  const elements = new Map();
  function make(id) {
    const listeners = {};
    const classes = new Set();
    const element = { id, listeners, children: [], style: {},
      classList: { add(n) { classes.add(n); }, remove(n) { classes.delete(n); },
        contains(n) { return classes.has(n); }, toggle(n, on) { if (on ?? !classes.has(n)) classes.add(n); else classes.delete(n); } },
      addEventListener(event, fn) { listeners[event] = fn; }, focus() { activeElement = element; },
      append(child) { element.children.push(child); }, replaceChildren() { element.children = []; },
      click() {
        const event = { prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
        byId("app").listeners.click?.(event);
        if (!event.stopped && !element.disabled) listeners.click?.(event);
      }
    };
    Object.defineProperty(element, "innerHTML", { set() { element.lastElementChild = {}; } });
    return element;
  }
  function byId(id) {
    if (!elements.has(id)) elements.set(id, make(id));
    return elements.get(id);
  }
  byId("youtube-loading").hidden = false;
  byId("app").hidden = true;
  byId("start-button").disabled = true;
  byId("category").value = "all";
  return {
    byId,
    document: { getElementById: byId, createElement: make, querySelectorAll: () => byId("choices").children,
      addEventListener() {}, get activeElement() { return activeElement; } }
  };
}

test("SDK lifecycle, paused input, ten-question score and replay", () => {
  const { byId, document } = mockDom();
  let sequence = 0, onPause, onResume;
  const frames = new Map(), calls = [];
  const window = {};
  const runtime = {
    window, document, ytgame: {
      game: {
        firstFrameReady() { assert.equal(byId("youtube-loading").hidden, false); calls.push("firstFrameReady"); },
        gameReady() { assert.equal(byId("app").hidden, false); assert.equal(byId("start-button").disabled, false); calls.push("gameReady"); }
      },
      system: { onPause(cb) { onPause = cb; }, onResume(cb) { onResume = cb; } }
    },
    requestAnimationFrame(cb) { frames.set(++sequence, cb); return sequence; },
    cancelAnimationFrame(id) { frames.delete(id); },
  };
  // Isolate the browser-targeted scripts from Node; the test SDK performs no network I/O.
  const scripts = ["youtube-adapter.js", "questions.js", "game.js"].map(name => staged[name]).join("\n");
  new Function(...Object.keys(runtime), scripts)(...Object.values(runtime));
  function frame() { for (const [id, fn] of [...frames]) { frames.delete(id); fn(); } }
  onPause();
  frame();
  assert.deepEqual(calls, []);
  onResume();
  frame();
  assert.deepEqual(calls, ["firstFrameReady"]);
  frame();
  assert.deepEqual(calls, ["firstFrameReady", "gameReady"]);
  byId("start-button").click();

  const q = byId("question-text").textContent;
  onPause();
  assert.equal(byId("app").inert, true);
  byId("choices").children[0].click();
  byId("next-button").click();
  assert.equal(byId("question-text").textContent, q);
  assert.equal(byId("next-button").listeners.click != null, true);
  onResume();
  assert.equal(byId("app").inert, false);

  for (let i = 1; i <= 10; i++) {
    assert.equal(byId("round-label").textContent, "QUESTION " + i + " OF 10");
    assert.equal(byId("choices").children.length, 4);
    byId("choices").children[0].click();
    byId("next-button").click();
  }
  assert.match(byId("result-copy").textContent, /^[0-9]+ of 10 answers right\.$/);
  assert.equal(byId("result-screen").classList.contains("hidden"), false);
  byId("replay-button").click();
  assert.equal(byId("round-label").textContent, "QUESTION 1 OF 10");
  assert.deepEqual(calls, ["firstFrameReady", "gameReady"]);
});
