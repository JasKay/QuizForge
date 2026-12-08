import { test, expect } from "./preview";
import type { Page } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { duelSchema } from "../lib/duel-storage";
import { rankedQuestions } from "../lib/league-questions";

test("two browsers queue, play all ten questions and see the same winner without a host", async ({ page, browser, baseURL }) => {
  test.setTimeout(75000);
  const db = new PGlite();
  const rivalContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 820 } });
  const b = await rivalContext.newPage();
  const deck = rankedQuestions("browser-test", 10);
  try {
    await db.exec("create schema buzzer; create table public.buzzer_user(id text primary key); insert into public.buzzer_user values('a'),('b');");
    for (const sql of duelSchema) await db.exec(sql);
    const mock = async (target: Page, user: string) => {
      await target.route("**/api/auth/get-session*", route => route.fulfill({
        json: { user: { id: user, name: "Test player", email: user + "@example.test" },
          session: { userId: user, expiresAt: new Date(Date.now()+3600000).toISOString() } },
      }));
      await target.route("**/api/preferences*", route => route.fulfill({ json: { goal: "curiosity", focus: [] } }));
      await target.route("**/api/duels", async route => {
        const data = route.request().postDataJSON();
        const row = await db.query<{ snapshot: unknown }>("select buzzer.live_duel_action($1,$2,$3,$4,$5,$6,$7) snapshot", [
          user, data.action, data.action === "find" ? randomUUID() : null, data.action === "find" ? JSON.stringify(deck) : null,
          data.duel ?? null, data.index ?? null, data.choice ?? null,
        ]);
        await route.fulfill({ json: row.rows[0].snapshot }).catch(() => {});
      });
    };
    await Promise.all([mock(page,"a"), mock(b,"b")]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await Promise.all([page.goto("/play?with=friends"), b.goto("/play?with=friends")]);
    await page.getByRole("link", { name: "Challenge", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Looking for a player" })).toBeVisible();
    await b.getByRole("link", { name: "Challenge", exact: true }).click();
    await Promise.all([page,b].map(p => expect(p.getByRole("heading", { name: "Opponent found" })).toBeVisible()));
    await db.exec("update buzzer.live_duels set opens=clock_timestamp()-interval '1 second',reveal=clock_timestamp()+interval '9 seconds'");
    for (let i = 0; i < 10; i++) {
      await Promise.all([page,b].map(p => expect(p.getByText(`Question ${i+1} of 10`, { exact: true })).toBeVisible()));
      await expect(page.getByRole("heading", { name: deck[i].prompt })).toBeVisible();
      await expect(b.getByRole("heading", { name: deck[i].prompt })).toBeVisible();
      const right = deck[i].choices[deck[i].answerIndex];
      const wrong = deck[i].choices[(deck[i].answerIndex+1)%4];
      await page.getByRole("button", { name:right, exact:true }).click();
      await expect(page.getByText("Answer locked in")).toBeVisible();
      await b.getByRole("button", { name:wrong, exact:true }).click();
      await expect(b.getByText("Not quite", { exact:false })).toBeVisible();
      await expect(page.getByRole("button", { name:right+", correct answer", exact:true })).toBeVisible();
      await db.exec("update buzzer.live_duels set reveal=clock_timestamp()-interval '2100 milliseconds'");
    }
    await expect(page.getByRole("heading", { name:"You win!" })).toBeVisible();
    await expect(b.getByRole("heading", { name:"Opponent wins" })).toBeVisible();
    await expect(page.getByText("10 / 10 correct")).toBeVisible();
    await expect(b.getByText("0 / 10 correct")).toBeVisible();
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await rivalContext.close();
    await db.close();
  }
});
