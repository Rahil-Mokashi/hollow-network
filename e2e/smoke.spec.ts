import { test, expect, startCampaign, walk } from "./game.ts";

test("Act I can be won with the keyboard", async ({ page }) => {
  await startCampaign(page);
  await expect(page.getByRole("status")).toContainText("You are in Hollow Entrance");
  await walk(page, /Chamber D/, 1);
  await walk(page, /The First Threshold/, 2);
  await expect(page.getByRole("dialog", { name: "Stage complete" })).toContainText("2 hops");
  await page.keyboard.press("Enter"); // the Continue button already has focus
  await expect(page.getByRole("heading", { name: /Flood Vault \(1\/2\)/ })).toBeVisible();
});

test("Breaker level 1 can be won, shared, and opened from the link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: /The Breaker/ }).click();
  await expect(page.getByText("The claim holds here")).toBeVisible();
  await page.getByLabel("New corridor from").selectOption("B");
  await page.getByLabel("New corridor to").selectOption("C");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("You broke it.")).toBeVisible();
  await expect(page.getByText(/^Step 3: Depth-first search went from B to C/)).toBeVisible();

  await page.getByRole("button", { name: "Copy challenge link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#breaker=v1.1.");
  await page.goto(link);
  await expect(page.getByText("This network already breaks the claim.")).toBeVisible();

  await page.goto("/#breaker=v1.3.AB2_AC5_BE4_CD-2_DE5_CB-4");
  await expect(page.getByText(/Dijkstra settled B at 2.*true distance is 1/)).toBeVisible();
});

test("a bad challenge link falls back to level 1 with a message", async ({ page }) => {
  await page.goto("/#breaker=v1.2.AB999_<script>");
  await expect(page.getByText(/challenge link could not be opened/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Level 1/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("The claim holds here")).toBeVisible();
});
