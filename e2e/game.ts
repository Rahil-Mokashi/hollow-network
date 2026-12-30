import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Every test runs on Low graphics and fails if the page throws or logs an error. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, run) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => localStorage.setItem("hollow-network-quality", "low"));
    await run(page);
    expect(errors).toEqual([]);
  },
});

export { expect };

/** Opens a screen by the buttons a player would use. */
export async function startCampaign(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the Network" }).press("Enter");
}

export async function skipStages(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i++) await page.getByRole("button", { name: /Skip stage/ }).click();
}

/** Presses the number key next to the way out with this name, and waits to arrive. */
export async function walk(page: Page, exit: RegExp, hopsAfter: number): Promise<void> {
  const button = page.getByRole("button", { name: exit });
  await expect(button).toBeVisible();
  const key = (await button.locator("kbd").textContent())!;
  await page.keyboard.press(key);
  await expect(page.locator(".hop-value")).toHaveText(String(hopsAfter));
}
