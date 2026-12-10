import { expect, test } from "./preview";

for (const [source, name, width, height] of [
  ["itch", "itch.io", 320, 568],
  ["crazygames", "CrazyGames", 1440, 900],
  ["poki", "Poki", 390, 844],
] as const) {
  test(`${name} referral opens a no-account Quick Play round and links to the full site`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const response = await page.goto(`/play-from/${source}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByText(`Welcome from ${name}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore Trivia Clan" })).toHaveAttribute("href", "/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole("link", { name: "Play a free round" }).click();
    await expect(page).toHaveURL(/\/arcade\/quick-play(?:\/index\.html)?$/);
    const start = page.locator("#start-button");
    await expect(start).toBeEnabled();
    await start.click();
    for (let i = 1; i <= 10; i++) {
      await expect(page.locator("#round-label")).toHaveText(`QUESTION ${i} OF 10`);
      await page.locator(".choice").first().click();
      await page.locator("#next-button").click();
    }
    await expect(page.locator("#result-screen")).toBeVisible();
  });
}

test("unknown partner slugs are 404s and not analytics dimensions", async ({ request }) => {
  expect((await request.get("/play-from/does-not-exist")).status()).toBe(404);
});
