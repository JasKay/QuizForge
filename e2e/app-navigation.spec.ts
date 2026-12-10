import { type Page } from "@playwright/test";
import { test, expect } from "./preview";
import { masteryProfile } from "../lib/mastery";
import { questions } from "../lib/questions";
type Goal = "curiosity" | "competition" | "team";

async function session(page: Page, goal?: Goal) {
  await page.route("**/api/auth/get-session*", route => route.fulfill({
    json: goal ? {
      user: { id: "layout-qa", name: "Layout Tester", email: "layout@example.test", emailVerified: true },
      session: { id: "layout-qa", userId: "layout-qa", expiresAt: new Date(Date.now() + 3600000).toISOString() },
    } : null,
  }));
  if (goal) {
    await page.route("**/api/preferences*", route => route.fulfill({ json: { goal, focus: [] } }));
    await page.route("**/api/rooms?config=1", route => route.fulfill({ json: { available: true } }));
    await page.route("**/api/mastery*", route => route.fulfill({ json: masteryProfile([]) }));
    await page.route("**/api/leagues", route => route.fulfill({ json: { member:false, alias:null, tier:"Bronze", points:0, rank:null, count:0, standings:[], today:null, resetAt:"2026-12-14T00:00:00.000Z" } }));
    await page.route("**/api/teams*", route => route.fulfill({ json: { team: null, matches: [] } }));
    await page.route("**/api/learn*", route => route.fulfill({ json: { catalog: [{ id: "trail-geography", title: "Explore the world", subject: "Geography", learned: 0, total: 5 }], xp: 0, due: 0 } }));
  }
}

for (const [label, width, height] of [["small phone", 360, 640], ["large phone", 430, 932], ["laptop", 1024, 768], ["desktop", 1440, 900]] as const) {
  test(`welcome, sign in and onboarding fit a ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await session(page);
    await page.goto("/");
    const headline = page.getByRole("heading", { name: /A little more/ });
    const art = page.locator(".tr-welcome-art");
    await expect(headline).toBeVisible();
    const copy = (await headline.boundingBox())!;
    const card = (await art.boundingBox())!;
    if (width >= 820) expect(card.x).toBeGreaterThan(copy.x + copy.width);
    else expect(card.y).toBeGreaterThan(copy.y + copy.height);
    await page.getByRole("link", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByLabel("Your name")).toBeVisible();
    await page.getByRole("link", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

for (const goal of ["curiosity", "competition", "team"] as const) {
  test(`one set of links works in the ${goal} desktop rail and phone tab bar`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await session(page, goal);
    await page.goto("/");
    await expect(page).toHaveURL(/\/home$/);
    const nav = page.getByRole("navigation", { name: /navigation/ });
    const main = page.locator("#app-content");
    await expect(nav).toBeVisible();
    await expect(page.locator("[data-experience]")).toHaveAttribute("data-experience", goal);
    const rail = (await nav.boundingBox())!;
    const content = (await main.boundingBox())!;
    expect(rail.x + rail.width).toBeLessThanOrEqual(content.x + 1);

    const routes = goal === "competition"
      ? [["Learn", "/learn"], ["Practice", "/practice"], ["Mastery", "/mastery"], ["Challenge", "/rooms"]]
      : goal === "team"
        ? [["My team", "/teams"], ["Game formats", "/play"], ["Live rooms", "/rooms"]]
        : [["Home", "/home"], ["Play", "/play"], ["League", "/leagues"], ["Badges", "/badges"], ["Progress", "/mastery"]];
    for (const [name, href] of routes) {
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(href + "$"));
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
    await page.setViewportSize({ width: 375, height: 667 });
    const tabs = (await nav.boundingBox())!;
    const phoneContent = (await main.boundingBox())!;
    expect(tabs.y).toBeGreaterThanOrEqual(phoneContent.y + phoneContent.height - 1);
    expect(tabs.width).toBe(375);
    await page.getByRole("link", { name: "Your account" }).click();
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("link", { name: "Trivia Clan home" }).click();
    await expect(page).toHaveURL(/\/home$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/account$/);
  });
}

test("an invite survives switching from sign in to onboarding; bad paths show a 404", async ({ page }) => {
  await session(page);
  const invited = "/rooms?code=AB12CD34&watch=1";
  await page.goto(invited);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe(invited);
  await page.getByRole("link", { name: "Get started" }).click();
  await expect(page.getByLabel("Your name")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("next")).toBe(invited);
  const response = await page.goto("/not-a-trivia-clan-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("game actions open the appropriate host, join and solo screens", async ({ page }) => {
  await session(page, "curiosity");
  await page.goto("/play");
  await expect(page.getByRole("link", { name: "Start round" })).toHaveAttribute("href", "/practice?mode=quick&from=play");
  await expect(page).toHaveURL(/\/play$/);
  await page.getByRole("link", { name: "Create room" }).click();
  await expect(page.getByRole("tab", { name: "Create room" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Game format")).toHaveCount(0);
  await expect(page.getByText("5 questions. Buzz first to answer.")).toBeVisible();
  await page.route("**/api/rooms", route => {
    expect(route.request().postDataJSON()).toMatchObject({ action: "create", mode: "classic", count: 5 });
    return route.fulfill({ status: 400, json: { error: "Test room not created." } });
  });
  await page.getByRole("button", { name: "Create room", exact: true }).click();
  await expect(page.getByText("Test room not created.", { exact: true })).toBeVisible();
  await page.unroute("**/api/rooms");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Play" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation").getByRole("link", { name: "Play" }).click();
  await page.getByRole("link", { name: "Join room" }).click();
  await expect(page.getByRole("tab", { name: "Join room" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Room link or code")).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Play" }).click();
  await expect(page.getByRole("link", { name: /Face-Off|Ultimate Challenge/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Movies & TV" }).click();
  await expect(page).toHaveURL(/mode=category&from=play&subject=Film%20%26%20Television$/);
  await expect(page.getByText("Question 1 of 5")).toBeVisible();
  await expect(page.getByRole("group", { name: "Answer choices" }).getByRole("button")).toHaveCount(4);
  await page.getByRole("link", { name: "Exit game" }).click();
  await expect(page).toHaveURL(/\/play$/);
});

test("Everyday friends setup and invites return players to the right screen", async ({ page }) => {
  await session(page, "curiosity");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/home");
  await page.getByRole("navigation").getByRole("link", { name: "Play" }).click();
  await page.getByRole("link", { name: "Join room" }).click();
  await expect(page.getByLabel("Room link or code")).toBeVisible();
  await page.getByRole("link", { name: "Back to play" }).click();
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.getByRole("link", { name: "Create room" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Challenge", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "With others" })).toHaveCount(0);
});

test("one Play screen shows all Everyday modes without a toggle", async ({ page }) => {
  await session(page, "curiosity");
  // Old links to the friends tab still land on the new, complete screen.
  await page.goto("/play?with=friends");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const quick = page.getByRole("link", { name: "Quick Play: Start round", exact: true });
    const challenge = page.getByRole("link", { name: "Challenge", exact: true });
    await expect(quick).toHaveAttribute("href", "/practice?mode=quick&from=play");
    await expect(challenge).toHaveAttribute("href", "/duel?find=1");
    await expect(page.getByRole("link", { name: "Movies & TV" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Weekly leagues/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create room" })).toHaveAttribute("href", "/rooms?host=1");
    await expect(page.getByRole("link", { name: "Join room" })).toHaveAttribute("href", "/rooms");
    await expect(page.getByRole("group", { name: "How to play" })).toHaveCount(0);
    const q = (await quick.boundingBox())!, c = (await challenge.boundingBox())!;
    expect(Math.abs(q.y - c.y)).toBeLessThan(2);
    expect(q.width).toBeGreaterThanOrEqual(44);
    expect(c.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("a friends invite uses the matching lobby and question board", async ({ page }) => {
  await session(page, "curiosity");
  const base = {
    id: "mock-room", code: "AB12CD34", title: "Friends match", status: "waiting", mode: "classic",
    index: 0, total: 5, seconds: 30, attempt: 1, armed: false,
    version: 1, server_time: new Date().toISOString(), me: "qa", my_role: "player",
    members: [{ id: "qa", name: "You", role: "player", team: "A", score: 0 }, { id: "host", name: "Alex", role: "moderator", team: "B", score: 0 }],
  };
  let room: Record<string, unknown> = base;
  await page.route("**/api/rooms?code=AB12CD34", route => route.fulfill({ json: { room } }));
  await page.route("**/api/rooms/stream*", route => route.fulfill({ status: 204 }));
  await page.goto("/rooms?code=AB12CD34");
  await expect(page.getByRole("heading", { name: "Invite your friends" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy room code AB12CD34" })).toBeVisible();
  room = { ...base, status: "open", armed: true, index: 1, version: 2,
    question: { id: "q1", subject: "Sports", text: "Which sport uses a shuttlecock?", choices: ["Badminton", "Football", "Tennis", "Golf"] } };
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(page.locator(".tc-friends-round .tc-round-question")).toContainText("Sports");
    await expect(page.getByRole("heading", { name: "Which sport uses a shuttlecock?" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("desktop rail starts with Home, reveals labels on hover or focus, and keeps the game in place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await session(page, "curiosity");
  await page.goto("/home");
  const rail = page.locator(".tc-navigation");
  const main = page.locator("#app-content");
  const nav = rail.getByRole("navigation");
  const home = nav.getByRole("link", { name: "Home", exact: true });
  await expect(rail).toHaveAttribute("data-expanded", "false");
  await expect(rail.getByRole("button")).toHaveCount(0);
  await expect(nav.getByRole("link").first()).toHaveAccessibleName("Home");
  const original = (await main.boundingBox())!.x;
  await home.hover();
  await expect(rail).toHaveAttribute("data-expanded", "true");
  await expect(home.getByText("Home")).toBeVisible();
  expect((await main.boundingBox())!.x).toBe(original);
  await page.mouse.move(1000, 100);
  await expect(rail).toHaveAttribute("data-expanded", "false");
  await page.getByRole("link", { name: "Your account" }).focus();
  await page.keyboard.press("Tab");
  await expect(home).toBeFocused();
  await expect(home.getByText("Home")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(rail).toHaveAttribute("data-expanded", "false");
  await expect(home).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(home.getByText("Home")).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(5);
});

test("HCASC formats stay available to Competition Prep and Teams", async ({ page }) => {
  await session(page, "competition");
  await page.goto("/home");
  await expect(page.getByRole("link", { name: /Ultimate Challenge/ })).toHaveAttribute("href", "/ultimate");
  await page.getByRole("link", { name: /Face-Off Head-to-head/ }).click();
  await expect(page.getByRole("combobox", { name: "Game format" })).toHaveValue("classic");
  await page.getByRole("navigation").getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: /Full match/ }).click();
  await expect(page.getByRole("combobox", { name: "Game format" })).toHaveValue("hcasc");
  await page.route("**/api/preferences*", route => route.fulfill({ json: { goal: "team", focus: [] } }));
  await page.goto("/play");
  await expect(page.getByRole("link", { name: /Ultimate Challenge/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Face-Off Practice/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Movies & TV" })).toHaveCount(0);
});

test("an existing account skips onboarding; a session outage does not send it to signup", async ({ page }) => {
  await session(page, "curiosity");
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/login?next=%2Fplay");
  await expect(page).toHaveURL(/\/play$/);
  await page.route("**/api/auth/get-session*", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Couldn’t check your sign-in" })).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
  await page.unroute("**/api/auth/get-session*");
  await session(page, "curiosity");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
});


test("Everyday keeps one primary action and comfortable type from phone to widescreen", async ({ page }) => {
  await session(page, "curiosity");
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Hi, Layout." })).toBeVisible();
  let previousSize = 0;
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 930 });
    const layout = await page.evaluate(() => {
      const home = document.querySelector<HTMLElement>(".bz-segment-everyday")!;
      const hero = home.querySelector<HTMLElement>(".bh-everyday-hero")!;
      const progress = home.querySelector<HTMLElement>(".bh-your-game")!;
      const title = home.querySelector<HTMLElement>(".bh-heading h1")!;
      const link = hero.querySelector("a")!;
      return {
        width: home.clientWidth,
        fullWidth: home.scrollWidth,
        titleSize: parseFloat(getComputedStyle(title).fontSize),
        actionSize: parseFloat(getComputedStyle(link).fontSize),
        actionHeight: link.getBoundingClientRect().height,
        heroBottom: hero.getBoundingClientRect().bottom,
        progressTop: progress.getBoundingClientRect().top,
      };
    });
    expect(layout.fullWidth).toBeLessThanOrEqual(layout.width + 1);
    if (width < 820) expect(layout.titleSize).toBeGreaterThanOrEqual(previousSize);
    else expect(layout.titleSize).toBe(26);
    expect(layout.titleSize).toBeLessThanOrEqual(46);
    expect(layout.actionSize).toBeGreaterThanOrEqual(width < 820 ? 15 : 14);
    expect(layout.actionHeight).toBeGreaterThanOrEqual(44);
    expect(layout.progressTop).toBeGreaterThanOrEqual(layout.heroBottom);
    if (width === 1920) expect(layout.width).toBeLessThanOrEqual(552);
    previousSize = layout.titleSize;
  }
  await expect(page.getByRole("link", { name: "Play a quick round" })).toHaveAttribute("href", "/practice?mode=quick&from=home");
  await expect(page.getByRole("link", { name: /Next badge: First Move/ })).toHaveAttribute("href", "/badges");
  await expect(page.getByRole("link", { name: "Weekly leagues" })).toHaveAttribute("href", "/leagues?from=home");
  await expect(page.getByRole("link", { name: "Explore Play" })).toHaveAttribute("href", "/play");
  await expect(page.getByRole("heading", { name: "Pick a topic" })).toHaveCount(0);
});

test("phone layout shows personal Home links and five nav tabs in one row", async ({ browser, baseURL }) => {
  const phone = await browser.newContext({ baseURL, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    const page = await phone.newPage();
    await session(page, "curiosity");
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/home");
      await expect(page.getByRole("heading", { name: "Ten questions", exact: true })).toBeVisible();
      const hero = (await page.getByRole("region", { name: "Quick play" }).boundingBox())!;
      const play = (await page.getByRole("link", { name: "Play a quick round" }).boundingBox())!;
      const badge = (await page.getByRole("link", { name: /Next badge: First Move/ }).boundingBox())!;
      const allPlay = (await page.getByRole("link", { name: "Explore Play" }).boundingBox())!;
      const nav = page.getByRole("navigation");
      const navBox = (await nav.boundingBox())!;
      expect(hero.height).toBeLessThan(155);
      expect(play.height).toBeGreaterThanOrEqual(44);
      expect(badge.height).toBeGreaterThanOrEqual(44);
      expect(badge.y + badge.height).toBeLessThan(navBox.y);
      if (height >= 667) expect(allPlay.y + allPlay.height).toBeLessThanOrEqual(navBox.y);
      const links = await nav.getByRole("link").evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect(); return [box.top, box.width];
      }));
      expect(links).toHaveLength(5);
      expect(links.every(([top,width]) => top === links[0][0] && width >= 44)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  } finally {
    await phone.close();
  }
});

test("Home shows the player’s badge, league position and suggested topic without copying Play", async ({ page }) => {
  await session(page, "curiosity");
  const history = questions.filter(q => q.subject === "History").slice(0, 4);
  const now = Date.now();
  await page.route("**/api/mastery*", route => route.fulfill({ json: masteryProfile(history.map((q,i) =>
    ({ id:String(i), questionId:q.id, at:now, correct:false, source:"play" as const }))) }));
  await page.route("**/api/leagues", route => route.fulfill({ json: { member:true, alias:"Player STARS", tier:"Silver", points:1200, rank:2, count:7, standings:[], today:null, resetAt:"2026-12-14T00:00:00.000Z" } }));
  await page.goto("/home");
  await expect(page.getByText("Silver League", { exact: true })).toBeVisible();
  await expect(page.getByText("#2 in your league · 1,200 pts", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Next badge: History · Bronze/ })).toHaveAttribute("href", "/badges");
  await expect(page.getByRole("link", { name: /History A topic to revisit/ })).toHaveAttribute("href", "/practice?mode=category&from=home&subject=History");
  await expect(page.locator(".tc-topic-deck")).toHaveCount(0);
  await page.getByRole("link", { name: "Explore Play" }).click();
  await expect(page.getByRole("heading", { name: "Pick a topic" })).toBeVisible();
});

test("desktop gives Play a compact footprint rather than scaling with the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 780 });
  await session(page, "curiosity");
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Quick Play", exact: true })).toBeVisible();
  await expect(page.getByText("Ten questions per round.")).toBeVisible();
  const measure = () => page.getByRole("region", { name: "Quick play" }).boundingBox();
  const laptop = (await measure())!;
  expect(laptop.width).toBeLessThanOrEqual(552);
  expect(laptop.height).toBeLessThan(110);
  await expect(page.getByRole("link", { name: "Explore Play" })).toBeInViewport();
  await page.setViewportSize({ width: 1920, height: 900 });
  const wide = (await measure())!;
  expect(wide.width).toBe(laptop.width);
  expect(wide.height).toBe(laptop.height);
});

for (const [width, height] of [[320, 568], [1440, 900]]) {
  test(`start, finish and return from Quick Play at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await session(page, "curiosity");
    await page.route("**/api/answer-explanation", r => r.fulfill({ json: { explanation: "Here is why the answer fits this question." } }));
    await page.goto("/home");
    await page.getByRole("link", { name: "Play a quick round" }).click();

    for (let index = 1; index <= 10; index++) {
      await expect(page.getByText(`Question ${index} of 10`, { exact: true })).toBeVisible();
      const answers = page.getByRole("group", { name: "Answer choices" }).getByRole("button");
      await expect(answers).toHaveCount(4);
      await answers.first().click();
      const next = page.getByRole("button", { name: index === 10 ? "Results" : "Next", exact: true });
      await expect(next).toBeFocused();
      await expect(next).toBeInViewport();
      await next.click();
    }

    await expect(page.getByText(/^Round complete$/i)).toBeVisible();
    await expect(page.getByRole("img", { name: /out of 3 round stars/ })).toBeVisible();
    await expect(page.getByText("Best streak")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play again" })).toBeInViewport();
    await page.getByRole("link", { name: "Back to home" }).click();
    await expect(page).toHaveURL(/\/home$/);
    await page.getByRole("link", { name: "Play a quick round" }).click();
    await page.getByRole("link", { name: "Exit game" }).click();
    await expect(page).toHaveURL(/\/home$/);
  });
}

test("phone question stays put as feedback appears", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await session(page, "curiosity");
  await page.addInitScript(() => { Math.random = () => 0.999999; });
  await page.goto("/home");
  await page.getByRole("link", { name: "Play a quick round" }).click();
  const heading = page.locator(".solo-question h1");
  const answers = page.getByRole("group", { name: "Answer choices" }).getByRole("button");
  await expect(heading).toBeVisible();
  const before = (await heading.boundingBox())!;
  const first = (await answers.first().boundingBox())!;
  const second = (await answers.nth(1).boundingBox())!;
  expect(first.y - (before.y + before.height)).toBeLessThan(38);
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
  await expect(page.getByRole("progressbar", { name: "Questions answered" })).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("button", { name: "Sumerians", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sumerians, correct answer", exact: true })).toBeVisible();
  await expect(page.getByText(/^\+\d+ pts$/)).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Questions answered" })).toHaveAttribute("aria-valuenow", "1");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport();
  expect((await heading.boundingBox())!.y).toBe(before.y);
});


test("a missed answer clearly marks both choices and teaches the correct answer", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await session(page, "curiosity");
  await page.addInitScript(() => { Math.random = () => 0.999999; });
  await page.route("**/api/answer-explanation", route => route.fulfill({ json: { explanation: "The Sumerians wrote using cuneiform." } }));
  await page.goto("/practice?mode=quick&from=play");
  await expect(page.locator(".tc-round-lives")).toContainText("10 lives remaining");
  await page.getByRole("button", { name: "Egyptians", exact: true }).click();
  await expect(page.locator(".tc-round-lives")).toContainText("9 lives remaining");
  await expect(page.getByRole("button", { name: "Egyptians, incorrect answer", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sumerians, correct answer", exact: true })).toBeVisible();
  await expect(page.getByText("The Sumerians wrote using cuneiform.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("Play, Challenge and Progress keep Home’s scale and margins across screen sizes", async ({ page }) => {
  await session(page, "curiosity");
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/home");
    const home = page.locator(".bz-segment-everyday");
    await expect(home).toBeVisible();
    const homeBox = (await home.boundingBox())!;
    for (const [path, title] of [["/play", "Play"], ["/rooms", "Challenge"], ["/mastery", "Progress"]]) {
      await page.goto(path);
      const panel = page.locator(".tc-compact-page");
      await expect(panel.getByRole("heading", { level: 1, name: title })).toBeVisible();
      if (title === "Progress") await expect(panel.getByRole("link", { name: "Quick Play" })).toBeVisible();
      const box = (await panel.boundingBox())!;
      expect(box.width).toBeLessThanOrEqual(552.1);
      if (width >= 820) {
        expect(Math.abs(box.width - homeBox.width)).toBeLessThan(3);
        expect(Math.abs(box.x - homeBox.x)).toBeLessThan(3);
        expect(await panel.locator("h1").evaluate((el) => getComputedStyle(el).fontSize)).toBe("26px");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await panel.locator("h1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThanOrEqual(26);
      const primary = panel.locator(title === "Play" ? ".tc-play-tile" : ".tc-page-action").first();
      expect((await primary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test("Challenge focuses the correct tab, accepts a room invite and shows errors in place", async ({ page }) => {
  await session(page, "curiosity");
  await page.route("**/api/rooms", route => {
    expect(route.request().postDataJSON()).toMatchObject({ action: "join", code: "A1B2C3D4", watch: true });
    return route.fulfill({ status: 404, json: { error: "That room has closed." } });
  });
  await page.goto("/rooms?host=1");
  const host = page.getByRole("tab", { name: "Create room" });
  const join = page.getByRole("tab", { name: "Join room" });
  await expect(host).toHaveAttribute("aria-selected", "true");
  await host.focus();
  await host.press("ArrowLeft");
  await expect(join).toBeFocused();
  await expect(join).toHaveAttribute("aria-selected", "true");
  const enter = page.getByRole("button", { name: "Join room" });
  await expect(enter).toBeDisabled();
  await page.getByLabel("Room link or code").fill("https://www.triviaclan.com/rooms?code=a1b2c3d4");
  const watch = page.getByLabel("Watch instead of playing");
  await watch.check();
  const label = page.locator(".tc-room-watch");
  expect(await label.evaluate(el => getComputedStyle(el).flexDirection)).toBe("row");
  expect((await watch.boundingBox())!.height).toBeLessThan(22);
  await enter.click();
  await expect(page.locator(".tc-room-entry").getByRole("alert")).toContainText("That room has closed.");
  await expect(page.getByLabel("Room link or code")).toHaveValue(/a1b2c3d4/);
});

test("Badges unlock from real XP and answers, not from opening the collection", async ({ page }) => {
  await session(page, "curiosity");
  const now = Date.now();
  const science = questions.find(q => q.subject === "Science")!;
  const history = questions.find(q => q.subject === "History")!;
  const geography = questions.find(q => q.subject === "Geography")!;
  const profile = masteryProfile([science, history, geography].map((q, i) => ({
    id: String(i), questionId: q.id, correct: i === 0, at: now, source: "play" as const,
  })), now);
  await page.goto("/badges");
  await expect(page.getByText("0 / 42 unlocked")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Next badge: First Move" })).toBeVisible();
  await page.getByRole("link", { name: "Play a round" }).click();
  await expect(page).toHaveURL(/from=badges$/);
  await expect(page.getByText("Question 1 of 10")).toBeVisible();
  await page.getByRole("link", { name: "Exit game" }).click();
  await expect(page).toHaveURL(/\/badges$/);
  await page.route("**/api/mastery*", route => route.fulfill({ json: profile }));
  await page.reload();
  await expect(page.getByText("2 / 42 unlocked")).toBeVisible();
  const grid = page.getByRole("list", { name: "Badge collection" });
  await expect(grid.getByRole("listitem").filter({ hasText: "Explorer" })).toContainText("Unlocked");
  await expect(grid.getByRole("listitem").filter({ hasText: "On a Roll" })).toContainText("3 / 10");
  await expect(grid.getByRole("listitem").filter({ hasText: "Quiz Ace" })).not.toContainText("Unlocked");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(grid).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("topic badge tiers show real counts and launch the matching round", async ({ page }) => {
  await session(page, "curiosity");
  await page.setViewportSize({ width: 390, height: 780 });
  const now = Date.now();
  const music = questions.filter(q => q.subject === "Music").slice(0, 5);
  const profile = masteryProfile(music.map((q, i) => ({
    id: String(i), questionId: q.id, correct: true, at: now, source: "play" as const,
  })), now);
  await page.route("**/api/mastery*", route => route.fulfill({ json: profile }));
  await page.goto("/badges");
  await page.locator("summary").filter({ hasText: /^Music/ }).click();
  const medals = page.getByRole("list", { name: "Music badges" });
  await expect(medals.getByRole("listitem").filter({ hasText: "Bronze" })).toContainText("Unlocked");
  await expect(medals.getByRole("listitem").filter({ hasText: "Silver" })).toContainText("5 / 15");
  await page.getByRole("link", { name: "Play Music", exact: true }).click();
  await expect(page).toHaveURL(/from=badges&subject=Music$/);
  await expect(page.getByText("Question 1 of 5", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Exit game" }).click();
  await expect(page).toHaveURL(/\/badges$/);
  await page.locator(".tc-badge-more summary").click();
  await expect(page.getByRole("list", { name: "More milestones" }).getByText("Trivia Legend")).toBeVisible();
});

test("Progress shows real profile totals, next practice and selectable topic details", async ({ page }) => {
  await session(page, "curiosity");
  const science = questions.find(q => q.subject === "Science")!;
  const history = questions.find(q => q.subject === "History")!;
  const now = Date.now();
  const profile = masteryProfile([
    { id: "s", questionId: science.id, correct: true, at: now, source: "play" },
    { id: "h", questionId: history.id, correct: false, at: now, source: "play" },
  ], now);
  await page.route("**/api/mastery*", route => route.fulfill({ json: profile }));
  await page.goto("/progress");
  await expect(page).toHaveURL(/\/mastery$/);
  await expect(page.locator(".tc-progress-summary")).toContainText(String(profile.xp));
  await expect(page.getByText("How recall and XP work", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Practise History" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Practise", exact: true })).toHaveAttribute("href", /mode=category&from=progress&subject=History$/);
  const topics = page.locator(".tc-topic-list");
  await page.getByLabel("Sort topics").selectOption("focus");
  await expect(topics.locator("summary").first()).toContainText("History");
  await topics.locator("summary").filter({ hasText: /^Science/ }).click();
  await expect(page.getByRole("img", { name: /^Science recall score/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Practise Science" })).toBeVisible();
  await topics.locator("summary").filter({ hasText: /^History/ }).click();
  await expect(page.getByRole("link", { name: "Practise Science" })).not.toBeVisible();
  await expect(page.getByRole("link", { name: "Practise History" })).toBeVisible();
});

test("app chrome stays compact without reducing tap targets or losing its actions", async ({ page }) => {
  await session(page, "curiosity");
  await page.goto("/home");
  const header = page.locator(".bz-header");
  const logo = header.getByRole("link", { name: "Trivia Clan home" });
  const xp = header.getByRole("link", { name: "0 XP, open Progress" });
  const hearts = header.locator(".tc-header-hearts");
  await expect(header.getByRole("button", { name: /notification settings/i })).toHaveCount(0);
  await expect(hearts).toContainText("10 lives in your next Quick Play round");
  const profile = header.getByRole("link", { name: "Your account" });
  await expect(logo.getByText("Trivia Clan", { exact: true })).toBeVisible();
  for (const [width, height] of [[320, 568], [390, 844], [768, 480], [1024, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const head = (await header.boundingBox())!;
    const brand = (await logo.boundingBox())!;
    const label = (await logo.locator(".tc-logo-text").boundingBox())!;
    const xpBox = (await xp.boundingBox())!;
    const heartsBox = (await hearts.boundingBox())!;
    const profileBox = (await profile.boundingBox())!;
    for (const box of [brand, xpBox, profileBox]) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    expect(brand.x + brand.width).toBeLessThan(heartsBox.x);
    expect(heartsBox.x + heartsBox.width).toBeLessThanOrEqual(xpBox.x);
    expect(xpBox.x + xpBox.width).toBeLessThanOrEqual(profileBox.x);
    expect(head.height).toBeLessThanOrEqual(width < 820 ? 50 : 54);
    expect(label.width).toBeLessThan(95);
    expect(await logo.locator(".tc-logo-text").evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await logo.locator("img").evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(26);
    expect((await profile.locator(".tc-header-icon").boundingBox())!.width).toBe(30);
    await expect(profile.locator(".tc-header-name"))[width < 820 ? "toBeHidden" : "toBeVisible"]();
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await xp.click();
  await expect(page).toHaveURL(/\/mastery$/);
  await profile.click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole("button", { name: /Install and reminders/ }).click();
  const panel = page.getByRole("complementary", { name: "Trivia Clan app options" });
  await expect(panel).toBeVisible();
  const panelBox = (await panel.boundingBox())!;
  expect(panelBox.x).toBeGreaterThanOrEqual(0);
  expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(320);
  await panel.getByRole("button", { name: "Dismiss app options" }).click();
  await expect(panel).toBeHidden();
  await expect(profile).toHaveAttribute("aria-current", "page");
  await logo.click();
  await expect(page).toHaveURL(/\/home$/);
});

test("the player bar refreshes saved XP without changing pages", async ({ page }) => {
  await session(page, "curiosity");
  let xp = 120;
  await page.route("**/api/mastery*", route => route.fulfill({ json: { ...masteryProfile([]), xp } }));
  await page.goto("/play");
  await expect(page.getByRole("link", { name: "120 XP, open Progress" })).toBeVisible();
  xp = 150;
  await page.evaluate(() => window.dispatchEvent(new Event("buzzer-mastery-saved")));
  await expect(page.getByRole("link", { name: "150 XP, open Progress" })).toBeVisible();
  await expect(page).toHaveURL(/\/play$/);
});

test("Everyday reaches opt-in league, completes a ranked round and can hide the result", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 690 });
  await session(page, "curiosity");
  const blank = { member: false, alias: null, tier: "Bronze", points: 0, rank: null, count: 0, standings: [], today: null, resetAt: "2026-12-14T00:00:00.000Z" };
  const joined = { ...blank, member: true, alias: "Player TEST1" };
  const scored = {
    ...joined, points: 400, rank: 2, count: 2, today: { correct: 4, points: 400 },
    standings: [
      { alias: "Player TEST2", self: false, rank: 1, points: 500 },
      { alias: "Player TEST1", self: true, rank: 2, points: 400 },
    ],
  };
  let listed = false;
  let submitted = false;
  await page.route("**/api/leagues", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: listed ? (submitted ? scored : joined) : blank });
      return;
    }
    const body = route.request().postDataJSON();
    switch (body.action) {
      case "join": listed = true; await route.fulfill({ json: joined }); break;
      case "start": await route.fulfill({ json: { round: { day: "2026-12-07", questions: Array.from({ length: 5 }, (_, i) => ({
        prompt: "Daily question " + (i + 1), subject: "Science", choices: ["First", "Second", "Third", "Fourth"],
      })) } } }); break;
      case "submit":
        expect(body).toEqual({ action: "submit", day: "2026-12-07", picks: [0, 0, 0, 0, 0] });
        submitted = true;
        await route.fulfill({ json: scored });
        break;
      case "leave": listed = false; await route.fulfill({ json: blank }); break;
      default: throw Error("Unexpected league action");
    }
  });
  await page.goto("/home");
  await page.getByRole("link", { name: /Weekly leagues/ }).click();
  await expect(page).toHaveURL(/\/leagues\?from=home$/);
  await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/home");
  await expect(page.getByRole("heading", { name: "Join the weekly league" })).toBeVisible();
  await expect(page.getByText(/Other signed-in players see/)).toHaveCount(0);
  await expect(page.getByText("How leagues work", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Join league" }).click();
  await expect(page.getByRole("heading", { name: "Bronze League" })).toBeVisible();
  await expect(page.getByText("Same five questions for everyone. One scored attempt.")).toHaveCount(0);
  const ladder = page.getByRole("list", { name: "League tiers" });
  await expect(ladder.getByRole("listitem")).toHaveCount(4);
  await expect(ladder.getByRole("listitem").filter({ hasText: "Bronze" })).toHaveAttribute("aria-current", "step");
  await expect(ladder.getByRole("listitem").filter({ hasText: "Silver" })).toContainText("800 pts");
  await expect(page.getByRole("navigation").getByRole("link", { name: "League", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Start round" }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByRole("heading", { name: "Daily question " + i })).toBeFocused();
    await page.getByRole("button", { name: "First", exact: true }).click();
    await page.getByRole("button", { name: i < 5 ? "Next question" : "Submit round", exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: "Round complete" })).toBeVisible();
  await expect(page.getByText("4/5 correct · +400 points")).toBeVisible();
  await expect(page.getByRole("link", { name: "Play casually" })).toHaveAttribute("href", "/practice?mode=quick&from=league-home");
  await expect(page.getByRole("list", { name: "Bronze standings" })).toContainText("Player TEST2");
  await expect(page.getByRole("button", { name: "Start round" })).toHaveCount(0);
  await page.getByRole("button", { name: "Hide my score" }).click();
  await expect(page.getByRole("button", { name: "Join league" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Bronze standings" })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  const surface = await page.locator(".tc-league-page").boundingBox();
  expect(surface?.width).toBe(552);
});

test("Competition Prep does not show Everyday ranked leagues on its home", async ({ page }) => {
  await session(page, "competition");
  await page.goto("/home");
  await expect(page.locator(".bz-segment-competition")).toBeVisible();
  await expect(page.getByRole("link", { name: /Weekly leagues/ })).toHaveCount(0);
});

test("Competition Prep fits small phones and uses two columns on desktop", async ({ page }) => {
  await session(page, "competition");
  await page.goto("/home");
  for (const width of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("heading", { name: "Competition Prep", exact: true })).toBeVisible();
    const feature = (await page.getByRole("region", { name: "Next session" }).boundingBox())!;
    const shortcuts = (await page.getByRole("region", { name: "Training shortcuts" }).boundingBox())!;
    if (width >= 920) expect(shortcuts.x).toBeGreaterThan(feature.x + feature.width);
    else {
      expect(shortcuts.y).toBeGreaterThan(feature.y + feature.height);
      const links = await page.getByRole("navigation").getByRole("link").all();
      const boxes = await Promise.all(links.map(link => link.boundingBox()));
      expect(boxes).toHaveLength(5);
      expect(new Set(boxes.map(box => Math.round(box!.y))).size).toBe(1);
    }
    expect(await page.evaluate(() => document.querySelector("#app-content")!.scrollWidth)).toBeCloseTo(
      await page.locator("#app-content").evaluate(el => el.clientWidth), 0);
  }
  await page.getByRole("link", { name: "Choose a topic", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Category drills" })).toBeVisible();
  await page.getByRole("combobox", { name: "Subject" }).selectOption("Geography");
  await page.getByRole("combobox", { name: "Difficulty" }).selectOption("Easy");
  await page.getByRole("button", { name: "Start practice" }).click();
  await expect(page.getByText(/Question 1 of/)).toBeVisible();
  await page.getByRole("link", { name: "Exit game" }).click();
  await expect(page).toHaveURL(/\/practice$/);
  await page.getByRole("link", { name: /Ultimate Challenge/ }).click();
  await expect(page.getByRole("heading", { name: /Ultimate\s*Challenge/i })).toBeVisible();
});

test("Competition review opens the actual due queue and starts a session", async ({ page }) => {
  await session(page, "competition");
  const question = { id: "review-1", text: "Which planet is closest to the Sun?", subject: "Science", difficulty: "Easy", choices: ["Mercury", "Earth", "Mars", "Venus"] };
  await page.route("**/api/learn*", route => {
    const isReview = new URL(route.request().url()).searchParams.has("review");
    return route.fulfill({
      json: { catalog: [], questions: isReview ? [question] : [], due: 1, xp: 0, total: 1, correct: 0, attempts: 1 },
    });
  });
  await page.goto("/home");
  await expect(page.getByText("1 question ready to revisit")).toBeVisible();
  await page.getByRole("link", { name: "Open review" }).click();
  await expect(page).toHaveURL(/\/learn\/review$/);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Learn" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Start review" }).click();
  await expect(page.getByText("Which planet is closest to the Sun?")).toBeVisible();
});

test("an existing Everyday player switches to Competition without losing interests", async ({ page }) => {
  await session(page, "curiosity");
  let goal = "curiosity";
  await page.route("**/api/preferences*", route => {
    if (route.request().method() === "POST") {
      const next = route.request().postDataJSON();
      expect(next).toEqual({ goal: "competition", focus: ["History"] });
      goal = next.goal;
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: { goal, focus: ["History"] } });
  });
  await page.goto("/home");
  await page.getByRole("link", { name: "Your account" }).click();
  await page.getByRole("combobox", { name: "Play mode" }).selectOption("competition");
  await page.getByRole("button", { name: "Switch mode" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Competition Prep" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Competition prep navigation" })).toBeVisible();
});

test("Everyday and Competition share the spotlight and action palette", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await session(page, "curiosity");
  const colors = async () => {
    const spotlight = page.locator(".tc-app-spotlight").first();
    await expect(spotlight).toBeVisible();
    return spotlight.evaluate(node => {
      const button = node.querySelector(".tc-app-spotlight-action")!;
      const base = getComputedStyle(node);
      const action = getComputedStyle(button);
      return [base.backgroundColor, base.color, action.backgroundColor, action.color, action.fontFamily];
    });
  };
  await page.goto("/home");
  const everyday = await colors();
  await page.route("**/api/preferences*", route => route.fulfill({ json: { goal: "competition", focus: [] } }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Competition Prep" })).toBeVisible();
  expect(await colors()).toEqual(everyday);
  await expect(page.getByRole("link", { name: "Choose a topic", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Play a quick round" })).toHaveCount(0);
});
