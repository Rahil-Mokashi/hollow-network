import { test, expect, startCampaign, walk } from "./game.ts";

test("the whole campaign can be won by keyboard, in 29 hops with rank S", async ({ page }) => {
  await startCampaign(page);
  const next = async () => {
    await expect(page.getByRole("dialog", { name: "Stage complete" })).toBeVisible();
    await page.keyboard.press("Enter");
  };
  const torch = () => page.keyboard.press("e");
  const route = async (...exits: RegExp[]) => {
    for (const [i, exit] of exits.entries()) await walk(page, exit, i + 1);
  };

  await route(/Chamber D/, /First Threshold/);
  await next();

  // Act II: before the Torch, nothing the fog hides may be listed.
  await expect(page.locator(".nav-empty")).toContainText("Nothing is lit yet");
  await expect(page.locator(".chamber-nav li")).toHaveCount(0);
  await torch();
  await walk(page, /Far Hollow/, 1);
  await torch();
  await walk(page, /Beacon Vault/, 2);
  await next();
  for (const [i, exit] of [/Hollow Bend/, /Far Reach/, /Deep Beacon/].entries()) {
    await torch();
    await walk(page, exit, i + 1);
  }
  await next();

  // Acts III and IV name unlit chambers only by direction.
  await route(/north-west/, /north/, /north-east/, /north/);
  await next();
  await route(/north-west/, /north/, /north-east/, /north/, /north-west/, /north/);
  await next();
  await route(/passage, north-west/, /passage, north-west/, /passage, north-east/, /passage, north/);
  await next();
  await route(/passage, north-west/, /passage, north-west/, /passage, north/, /passage, north-east/, /passage, north/);
  await next();

  await walk(page, /north-west/, 1);
  await page.keyboard.press("e");
  await walk(page, /Far Relay/, 2);
  await walk(page, /Convergence/, 3);
  const finale = page.getByRole("dialog", { name: "Campaign complete" });
  await expect(finale).toContainText("29/29");
  await expect(finale.locator(".grade-letter")).toHaveText("S");

  await finale.getByRole("button", { name: "Play again" }).click();
  await expect(page.getByText(/Best run: S rank/)).toBeVisible();
});

test("the debrief finds the detour, and a reload offers to continue", async ({ page }) => {
  await startCampaign(page);
  await walk(page, /Chamber A/, 1);
  await walk(page, /Hollow Entrance/, 2);
  await walk(page, /Chamber D/, 3);
  await walk(page, /First Threshold/, 4);
  await page.getByRole("button", { name: /^Debrief/ }).click();
  await expect(page.getByText("You left the shortest route at hop 1, going from Hollow Entrance to Chamber A. It cost 2 hops more")).toBeVisible();
  await page.getByRole("button", { name: "Forward" }).click();
  await expect(page.getByText("Take Hollow Entrance from the front.")).toBeVisible();
  await expect(page.locator(".pseudocode [aria-current]")).toContainText("take the front of the queue");
  await page.getByRole("button", { name: /^Continue to Act II/ }).click();
  await expect(page.getByRole("heading", { name: /Flood Vault \(1\/2\)/ })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /^Continue: Act II — The Flood Vault \(1\/2\)/ }).click();
  await expect(page.getByRole("heading", { name: /Flood Vault \(1\/2\)/ })).toBeVisible();
  await expect(page.getByText(/^Practice run/)).toBeVisible();
});
