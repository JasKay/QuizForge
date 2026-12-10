"use strict";
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium } = require("playwright");
const assets = { "index.html": "text/html", "styles.css": "text/css", "questions.js": "application/javascript", "game.js": "application/javascript", "bird.png": "image/png" };
(async () => {
  const server = createServer(async (req, res) => {
    const filename = new URL(req.url, "http://localhost").pathname.split("/").pop() || "index.html";
    if (!Object.hasOwn(assets, filename)) { res.writeHead(404).end(); return; }
    res.setHeader("Content-Type", assets[filename]);
    res.end(await readFile(join(__dirname, "../public/arcade/quick-play", filename)));
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
    const url = "http://127.0.0.1:" + server.address().port + "/arcade/quick-play/";
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => {
      window.oscillatorsPlayed = 0;
      const original = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.oscillatorsPlayed += 1;
        return original.call(this);
      };
    });
    await page.goto(url);
    assert.equal(await page.evaluate(() => window.oscillatorsPlayed), 0);
    await page.getByRole("button", { name: "Let’s play" }).tap();
    await page.waitForFunction(() => window.oscillatorsPlayed > 0);
    await page.getByRole("button", { name: "Music on" }).tap();
    assert.equal(await page.getByRole("button", { name: "Music off" }).getAttribute("aria-pressed"), "false");
    async function answer(correct) {
      const title = await page.locator("#question-text").innerText();
      const actual = await page.evaluate(title => TRIVIA_QUESTIONS.find(q => q.question === title).answer, title);
      const choices = page.locator(".choice");
      for (const choice of await choices.all()) {
        if ((await choice.locator("span").last().innerText() === actual) === correct) { await choice.tap(); break; }
      }
    }
    for (let i = 0; i < 10; i += 1) {
      await answer(i < 3);
      if (i === 2) assert.equal(await page.locator("#round-xp").innerText(), "+35 XP");
      if (i === 5) assert.equal(await page.locator("#hearts").getAttribute("aria-label"), "0 of 3 hearts left");
      await page.locator("#next-button").tap();
    }
    assert.match(await page.locator("#result-xp").innerText(), /^\+35 XP/);
    await page.reload();
    assert.equal(await page.locator("#profile-xp").innerText(), "Level 1 · 35 XP");
    assert.ok(await page.getByRole("button", { name: "Music off" }).isVisible());
    await page.getByRole("button", { name: "Let’s play" }).tap();
    assert.equal(await page.locator("#hearts").getAttribute("aria-label"), "3 of 3 hearts left");
    for (let i = 0; i < 10; i += 1) { await answer(true); await page.locator("#next-button").tap(); }
    assert.match(await page.locator("#result-xp").innerText(), /^\+130 XP · 15 heart bonus · Level 2/);
    assert.equal(await page.evaluate(() => window.oscillatorsPlayed), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.getByRole("button", { name: "Choose another mix" }).tap();
    assert.equal(await page.locator("#profile-xp").innerText(), "Level 2 · 165 XP");
    assert.deepEqual(errors, []);
    console.log("PASS: ten questions at zero hearts, scoring, streak/heart bonuses, levels, music gesture/mute, persistence, and 320px layout.");
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
