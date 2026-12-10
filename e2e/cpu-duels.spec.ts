import { test, expect } from "./preview";
import type { Page } from "@playwright/test";
import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { duelSchema } from "../lib/duel-storage";
import { botDeck } from "../lib/bot-duel";
import { rankedQuestions } from "../lib/league-questions";

test("an empty queue offers three disclosed CPU opponents and starts a real timed round", async ({ page }) => {
  test.setTimeout(35000);
  const db = new PGlite();
  try {
    await db.exec("create schema buzzer; create table public.buzzer_user(id text primary key); insert into public.buzzer_user values('a');");
    for (const sql of duelSchema) await db.exec(sql);
    const deck = rankedQuestions("browser-cpu", 10);
    const cpu = botDeck(deck,"medium");
    await page.route("**/api/auth/get-session*", route => route.fulfill({
      json:{user:{id:"a",name:"Test player",email:"a@example.test"},session:{userId:"a",expiresAt:new Date(Date.now()+3600000).toISOString()}},
    }));
    await page.route("**/api/preferences*", route => route.fulfill({json:{goal:"curiosity",focus:[]}}));
    await page.route("**/api/duels", async route => {
      const data = route.request().postDataJSON();
      if (data.action==="bot") expect(data.difficulty).toBe("medium");
      const id = ["find","bot"].includes(data.action) ? randomUUID() : null;
      const row = await db.query<{ snapshot: unknown }>("select buzzer.live_duel_action($1,$2,$3,$4,$5,$6,$7) snapshot", [
        "a", data.action, id, data.action === "bot" ? JSON.stringify(cpu) : id ? JSON.stringify(deck) : null,
        data.duel ?? null, data.index ?? null, data.choice ?? null,
      ]);
      await route.fulfill({ json: row.rows[0].snapshot }).catch(()=>{});
    });
    await page.setViewportSize({width:390,height:820});
    await page.goto("/play");
    await page.getByRole("link",{name:"Challenge",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Looking for a player"})).toBeVisible();
    await expect(page.getByRole("heading",{name:"Play a CPU opponent"})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"Easy",exact:true})).toBeVisible({timeout:11000});
    await expect(page.getByRole("button",{name:"Hard",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Medium",exact:true}).click();
    await expect(page.getByRole("heading",{name:"CPU match"})).toBeVisible();
    await expect(page.getByText("CPU · Medium",{exact:true})).toBeVisible();
    await expect(page.getByText(cpu.bot.name,{exact:true})).toBeVisible();
    await expect(page.getByText("Question 1 of 10",{exact:true})).toBeVisible({timeout:8000});
    await page.getByRole("button",{name:deck[0].choices[deck[0].answerIndex],exact:true}).click();
    await expect(page.getByText(/Correct · \+\d+ points/)).toBeVisible({timeout:8000});
    await expect(page.getByText("Question 2 of 10",{exact:true})).toBeVisible();
    await expect(page.getByText(/CPU · Medium/)).toBeVisible();
  } finally { await db.close(); }
});
