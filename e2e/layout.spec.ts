import { test, expect, startCampaign, skipStages, walk } from "./game.ts";
import type { Page } from "@playwright/test";

/** No two panels may overlap, none may leave the screen, and the page may not scroll sideways. */
async function expectTidy(page: Page, screen: string): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const boxes = [...document.querySelectorAll(".panel")]
      .map((el) => ({ name: el.className, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0);
    boxes.forEach((a, i) => {
      if (a.r.left < -1 || a.r.top < -1 || a.r.right > innerWidth + 1 || a.r.bottom > innerHeight + 1) found.push(`${a.name} leaves the screen`);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.r.right <= b.r.left + 1 || b.r.right <= a.r.left + 1 || a.r.bottom <= b.r.top + 1 || b.r.bottom <= a.r.top + 1;
        if (!apart) found.push(`${a.name} overlaps ${b.name}`);
      }
    });
    if (document.documentElement.scrollWidth > innerWidth) found.push("the page scrolls sideways");
    return found;
  });
  expect(problems, screen).toEqual([]);
}

for (const [width, height] of [[1366, 768], [390, 844]]) {
  test(`nothing overlaps at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startCampaign(page);
    for (let stage = 0; stage < 8; stage++) {
      await expectTidy(page, `stage ${stage + 1}`);
      await skipStages(page, 1);
    }
    const finale = page.getByRole("dialog", { name: "Campaign complete" });
    await expectTidy(page, "finale");

    await finale.getByRole("button", { name: /The Maze/ }).click();
    for (const strategy of ["Dijkstra", "Euclidean"]) await page.getByRole("button", { name: strategy }).click();
    await expectTidy(page, "maze");
    await page.getByRole("button", { name: /Try SortCraft/ }).click();
    await page.getByRole("button", { name: "Merge Sort" }).click();
    await expectTidy(page, "sort");
    await page.getByRole("button", { name: /Try the Archive/ }).click();
    await expectTidy(page, "archive");
    await page.getByRole("button", { name: "Return to Title" }).click();
    await expect(page.getByRole("button", { name: /^Continue/ })).toBeVisible();
    await expectTidy(page, "title");

    for (const link of ["v1.1.AB1_BF1_AC1_CD1_DE1_EF1_BC1", "v1.2.AB4_AC5_BD5_BF4_CE6_DG20_EG8_FG7", "v1.3.AB2_AC5_BE4_CD-2_DE5_CB-4", "v1.4.AB7_BF8_AC1_CD1_DE1_EF9"]) {
      await page.goto(`/#breaker=${link}`);
      await expect(page.getByText("already breaks the claim")).toBeVisible();
      await page.getByRole("button", { name: "Show a hint" }).click();
      await expectTidy(page, link);
    }

    await page.goto("/");
    await page.getByRole("button", { name: "Enter the Network" }).click();
    await walk(page, /Chamber D/, 1);
    await walk(page, /First Threshold/, 2);
    await page.getByRole("button", { name: /^Debrief/ }).click();
    await expectTidy(page, "debrief");
  });
}
