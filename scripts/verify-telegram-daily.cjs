"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {createServer} = require("node:http");
const {join} = require("node:path");
const {tmpdir} = require("node:os");
const vm = require("node:vm");
const daily = require("../portal-prototypes/telegram-daily/daily.js");
const {build} = require("./build-telegram-daily.cjs");
const context = vm.createContext({});
const questions = fs.readFileSync(join(__dirname, "../public/arcade/quick-play/questions.js"), "utf8");
vm.runInContext(questions, context);
const bank = vm.runInContext("JSON.stringify(TRIVIA_QUESTIONS)", context);
const sample = JSON.parse(bank);
test("shared UTC day is pinned to the last seven days", () => {
  const now = new Date("2026-12-10T23:59:59.999Z");
  assert.equal(daily.pickDay(null, now), "2026-12-10");
  assert.equal(daily.pickDay("d2026-12-04", now), "2026-12-04");
  for (const value of ["2026-12-04", "d2026-12-03", "d2026-12-11", "d2026-11-31", "d2026-99-99", "<script>"])
    assert.equal(daily.pickDay(value, now), "2026-12-10");
  assert.equal(daily.pickDay(null, new Date("2026-12-11T00:00:00Z")), "2026-12-11");
});
test("same questions and order for a shared day, with a new mixed round next day", () => {
  const a = daily.roundFor(sample, "2026-12-10");
  assert.deepEqual(a, daily.roundFor(sample, "2026-12-10"));
  assert.notDeepEqual(a.map(q=>q.question), daily.roundFor(sample, "2026-12-11").map(q=>q.question));
  assert.equal(a.length, 10);
  assert.equal(new Set(a.map(q=>q.question)).size, 10);
  assert.equal(new Set(a.map(q=>q.category)).size, new Set(sample.map(q=>q.category)).size);
  for (const q of a) assert.ok(q.choices.includes(q.answer));
});
test("share URL permits only a configured bot, date and plausible score; no identity", () => {
  const link = new URL(daily.scoreShare("TriviaClanTestBot", "2026-12-10", 8));
  assert.equal(link.hostname, "t.me");
  assert.equal(link.pathname, "/share/url");
  assert.equal(link.searchParams.get("url"), "https://t.me/TriviaClanTestBot?startapp=d2026-12-10");
  assert.match(link.searchParams.get("text"), /8\/10 on Trivia Clan Daily/);
  for (const args of [["","2026-12-10",8], ["evil.com/Bot","2026-12-10",8], ["RealBot","2026-99-99",8], ["RealBot","2026-12-10",11]])
    assert.equal(daily.scoreShare(...args),null);
});
test("two browser sessions complete the ten-question package; share is opt-in", {skip: process.env.TELEGRAM_TEST_BROWSER !== "1"}, async () => {
  const {chromium} = require("playwright");
  const tmp = fs.mkdtempSync(join(tmpdir(), "telegram-daily-qa-"));
  const staged = build(join(tmp, "build"));
  fs.writeFileSync(join(staged, "config.js"), 'window.TRIVIA_TELEGRAM_CONFIG={botUsername:"TriviaClanTestBot"};');
  const mime = {"index.html":"text/html", "app.js":"application/javascript", "daily.js":"application/javascript", "questions.js":"application/javascript", "config.js":"application/javascript", "styles.css":"text/css","bird.png":"image/png"};
  const server = createServer((req,res)=>{
    const file = new URL(req.url,"http://localhost").pathname.slice(1) || "index.html";
    if (!Object.hasOwn(mime,file)) { res.writeHead(404).end(); return; }
    res.setHeader("Content-Type",mime[file]);
    res.end(fs.readFileSync(join(staged,file)));
  });
  let browser;
  try {
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    browser = await chromium.launch();
    const desk = await browser.newPage({viewport:{width:1400,height:900}});
    const phone = await browser.newPage({viewport:{width:320,height:620},isMobile:true,hasTouch:true});
    for (const page of [desk,phone]) {
      await page.route("https://telegram.org/js/telegram-web-app.js", route=>route.fulfill({contentType:"application/javascript",body:'window.Telegram={WebApp:{platform:"android",ready(){document.documentElement.dataset.ready="yes"},openTelegramLink(link){window.sharedLink=link}}};'}));
      await page.goto("http://127.0.0.1:"+server.address().port+"/");
      assert.equal(await page.locator("html").getAttribute("data-ready"), "yes");
      await page.getByRole("button",{name:"Play daily quiz"}).click();
    }
    for (let i=0;i<10;i++) {
      const p=await desk.locator("#question").innerText();
      assert.equal(await phone.locator("#question").innerText(), p);
      assert.deepEqual(await desk.locator("#choices button").allTextContents(),await phone.locator("#choices button").allTextContents());
      await desk.locator("#choices button").first().click();
      await phone.locator("#choices button").last().tap();
      await desk.locator("#next").click();
      await phone.locator("#next").tap();
    }
    assert.match(await phone.locator("#score").innerText(), /^([0-9]|10)\/10$/);
    assert.equal(await phone.evaluate(()=>window.sharedLink),undefined);
    const share = phone.getByRole("link",{name:"Share to Telegram"});
    const href = await share.getAttribute("href");
    await share.tap();
    assert.equal(await phone.evaluate(()=>window.sharedLink),href);
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),320);
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
    fs.rmSync(tmp,{recursive:true,force:true});
  }
});
