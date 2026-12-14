import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("shows controls once and pauses and restarts either mode", async ({ page }) => {
  await page.goto("./");
  const guide = page.locator("#control-guide");
  await expect(guide).toHaveAttribute("open", "");
  await expect(guide).toContainText("方向鍵");
  await page.reload();
  await expect(guide).not.toHaveAttribute("open", "");
  await guide.locator("summary").click();
  await expect(guide).toHaveAttribute("open", "");

  await page.locator("#mode-endless").click();
  await page.locator("#endless-pause").click();
  const menu = page.getByRole("dialog", { name: "暫停" });
  await expect(menu).toBeVisible();
  const read = () => page.evaluate(() => (window as unknown as { __getGameState(): unknown }).__getGameState());
  const before = await read();
  await page.keyboard.press("ArrowLeft");
  expect(await read()).toEqual(before);
  await expect(menu.getByRole("link")).toHaveAttribute("href", "../");
  await menu.getByRole("button", { name: "重新開始" }).click();
  await expect(menu).toBeHidden();

  await page.locator("#endless-home").click();
  await page.locator("#mode-adventure").click();
  await page.locator("#adv-offers [data-pause]").click();
  await menu.getByRole("button", { name: "重新開始" }).click();
  await expect(page.locator("#adv-offers")).toBeVisible();
  await expect(menu).toBeHidden();
});

test("starting a new run preserves an unsupported original save", async ({ page }) => {
  const unsupported = JSON.stringify({ version: 99, run: { opaque: "older build must preserve this" } });
  await page.addInitScript(raw => localStorage.setItem("mathMerge10AdventureRun", raw), unsupported);
  await page.goto("./");
  await expect(page.locator("#mode-continue")).toBeHidden();
  await page.locator("#mode-adventure").click();
  expect(await page.evaluate(() => localStorage.getItem("mathMerge10AdventureRun"))).toBe(unsupported);
  await page.reload();
  await expect(page.locator("#mode-continue")).toBeVisible();
});
