import { test, expect, type Page } from "@playwright/test";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { NO_DEBUG_START, getRun, patchBattle, pickOffer, waitIdle } from "./adventureHelpers";

test.use(NO_DEBUG_START);

const screens = {
  en: {
    subtitle: "Make 10. Cast magic.",
    guide: "How to play",
    best: "Best: 321",
    help: "Power-up help",
    trophies: "Career trophies",
    gamesPlayed: "1,500 games 🔄",
    gamesBeyondDiamond: "Beyond diamond: +1,000 games",
    scoreMatches: "1,234 times / Goal: 1",
    adventureTrophies: "Forest Conqueror",
    pause: "Pause",
    resume: "Resume",
    gate: "Ask a parent to answer",
    tip: "Wrong answer. Purchase canceled",
    offers: "Choose a starting relic",
    reward: "Battle won! Choose a reward",
    heal: "Restore 3 HP",
    enemy: "Round Slime",
    intent: "Attack",
    spell: "Hammer",
    defeat: "💀 Adventure lost",
    oldRun: "Battle 1/9",
    gameOver: "Game Over",
  },
  "zh-TW": {
    subtitle: "湊 10，施展魔法",
    guide: "操作提示",
    best: "最高分：321",
    help: "道具說明",
    trophies: "生涯獎盃",
    gamesPlayed: "1500 局 🔄",
    gamesBeyondDiamond: "超越鑽石 +1000 局",
    scoreMatches: "1234 次 / 目標 1",
    adventureTrophies: "森林征服者",
    pause: "暫停",
    resume: "繼續",
    gate: "請家長作答",
    tip: "答案不正確，已取消",
    offers: "選擇一個起始遺物",
    reward: "戰鬥勝利！選擇一個獎勵",
    heal: "回復 3 血",
    enemy: "圓史萊姆",
    intent: "攻擊",
    spell: "碎石",
    defeat: "💀 冒險失敗",
    oldRun: "第 1/9 場",
    gameOver: "遊戲結束",
  },
} as const;

async function checkLayout(page: Page, selectors: string): Promise<void> {
  const overflow = await page.locator(selectors).evaluateAll((elements) => {
    const issues = [];
    if (document.documentElement.scrollWidth - innerWidth > 1) issues.push("page");
    for (const el of elements) {
      const box = el.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2) {
        issues.push(el.id || el.className);
      }
    }
    return issues;
  });
  expect(overflow).toEqual([]);
}

const viewports = [
  { label: "desktop", width: 1280, height: 720 },
  { label: "phone", width: 390, height: 844 },
  { label: "small-phone", width: 360, height: 640 },
  { label: "landscape", width: 844, height: 390 },
];

for (const lang of ["en", "zh-TW"] as const) {
  const copy = screens[lang];
  for (const { label, width, height } of viewports) {
    test.describe(`${lang} on ${label}`, () => {
      test.use({ viewport: { width, height }, hasTouch: label !== "desktop", isMobile: label !== "desktop" });

      test("menu, training, help, trophies, pause, native gate, battle, offers and results", async ({ page }) => {
        const shots = process.env.MERGE10_I18N_SHOTS;
        const shot = async (screen: string) => {
          if (shots && (label === "desktop" || label === "phone")) {
            const name = lang === "en" ? "en" : "zh";
            await page.screenshot({ path: join(shots, `${name}-${label}-${screen}.png`), animations: "disabled" });
          }
        };

        await page.addInitScript(() => {
          localStorage.setItem("mathMerge10BestScore", "321");
          localStorage.setItem("mathMerge10Stats", JSON.stringify({ playCount: 1500, score100Count: 1234 }));
          localStorage.setItem("mathMerge10Trophies", JSON.stringify({
            play_bronze: 1, play_silver: 2, play_gold: 3, play_diamond: 4,
          }));
          // Exercise the native controls without initiating a StoreKit purchase.
          Object.assign(window, {
            Capacitor: {
              Plugins: {
                TipJar: {
                  getProducts: async () => ({ products: [{ id: "com.kyoangel.mathmerge10.tip.small", price: "$0.99" }] }),
                  purchase: async () => { throw new Error("The wrong answer must not start a purchase"); },
                },
              },
            },
          });
        });

        await page.goto(`./?seed=17&lang=${lang}`);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(page.locator("#mode-menu-sub")).toHaveText(copy.subtitle);
        await expect(page.locator("#control-guide summary")).toHaveText(copy.guide);
        await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
          "href", lang === "en" ? "/merge10/manifest-en.json" : "/merge10/manifest.json",
        );
        await checkLayout(page, "#mode-menu-card, #mode-adventure, #mode-endless");
        await shot("menu");

        await page.locator("#mode-trophies").click();
        await expect(page.locator("#adv-trophy-list")).toContainText(copy.adventureTrophies);
        const trophyBodies = page.locator("#adv-trophy-list .tm-single-body");
        await expect(trophyBodies).toHaveCount(6);
        const rowsWithSharedLines = await trophyBodies.evaluateAll((bodies) =>
          bodies.filter((body) => {
            const [description, relic] = body.querySelectorAll("small");
            return !description || !relic ||
              relic.getBoundingClientRect().top < description.getBoundingClientRect().bottom;
          }).map((body) => body.querySelector("strong")?.textContent),
        );
        expect(rowsWithSharedLines).toEqual([]);
        await page.locator("#adv-trophy-close").click();

        await page.locator("#mode-endless").click();
        await expect(page.locator("#hud-best")).toHaveText(copy.best);
        await expect(page.locator("#game-over h2")).toHaveText(copy.gameOver);
        await checkLayout(page, "#game-wrapper, #hud, #hud-scores, #hud-buttons");
        await shot("endless");

        await page.locator("#hud-powerup-info").click();
        await expect(page.locator("#powerup-modal-card h3")).toHaveText(copy.help);
        await checkLayout(page, "#powerup-modal-card, .pm-body");
        await shot("help");

        await page.locator(".tipjar-btn").first().click();
        await expect(page.getByRole("dialog")).toHaveAccessibleName(new RegExp(copy.gate));
        await page.locator("#parental-gate-input").fill("1");
        await page.locator("#parental-gate-ok").click();
        await expect(page.locator("#tipjar-status")).toHaveText(copy.tip);
        await page.locator("#powerup-modal-close").click();

        await page.locator("#hud-trophy").click();
        await expect(page.locator("#trophy-modal-card h3")).toHaveText(copy.trophies);
        await expect(page.locator("#trophy-modal-list .tm-beyond-count")).toHaveText(copy.gamesPlayed);
        await expect(page.locator("#trophy-modal-list .tm-beyond-sub")).toHaveText(copy.gamesBeyondDiamond);
        await expect(page.locator("#trophy-modal-list")).toContainText(copy.scoreMatches);
        await checkLayout(page, "#trophy-modal-card, .tm-prog-top");
        await shot("trophies");
        await page.locator("#trophy-modal-close").click();

        await page.locator("#endless-pause").click();
        const pause = page.getByRole("dialog", { name: copy.pause });
        await expect(pause).toBeVisible();
        await pause.getByRole("button", { name: copy.resume }).click();

        await page.locator("#endless-home").click();
        await page.locator("#mode-adventure").click();
        await expect(page.locator("#adv-offers-title")).toHaveText(copy.offers);
        await checkLayout(page, "#adv-offers .adv-modal-card, .adv-offer");
        await shot("offers");
        await pickOffer(page);
        await expect(page.locator("#adv-enemy-name")).toHaveText(copy.enemy);
        await expect(page.locator("#adv-intent")).toContainText(copy.intent);
        await expect(page.locator('.adv-spell[data-spell="hammer"]')).toHaveAccessibleName(new RegExp(copy.spell));
        await checkLayout(page, "#adv-screen, #adv-stage, #adv-enemy-info, #adv-intent, .adv-spell, #adv-board");
        await shot("battle");

        await patchBattle(page, { enemyHp: 10, grid: [[4, 6, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]] });
        await page.keyboard.press("ArrowLeft");
        await expect(page.locator("#adv-offers-title")).toHaveText(copy.reward);
        const heal = page.locator('.adv-offer[data-kind="heal"]');
        await expect(heal).toContainText(copy.heal);
        await heal.click();

        await page.locator("#adv-home").click();
        await page.locator("#mode-adventure").click();
        await pickOffer(page);
        await patchBattle(page, { heroHp: 1, countdown: 1, grid: [[5, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]] });
        // Input is ignored while the previous win is still animating.
        await waitIdle(page);
        // A simple move spends the last countdown tick on the Slime's attack.
        await page.keyboard.press("ArrowRight");
        await expect(page.locator("#adv-result-title")).toHaveText(copy.defeat);
        await checkLayout(page, "#adv-result .adv-modal-card, #adv-result-title, #adv-result-lines");
        await shot("result");
      });
    });
  }
}

test("query, stored language, browser language and an unversioned save", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: "zh-HK" });
  try {
    const page = await context.newPage();
    await page.goto("./");
    await expect(page.locator("#mode-menu-sub")).toHaveText(screens["zh-TW"].subtitle);

    await page.locator("#mode-adventure").click();
    await pickOffer(page);
    const oldRun = await getRun(page);
    // Version 1 predates localization. Leave only its original storage key.
    await page.evaluate(() => {
      localStorage.removeItem("mathMerge10AdventureRun:v1");
      localStorage.setItem("gk:lang", "en");
    });
    await page.reload();
    await expect(page.locator("#mode-continue-info")).toContainText(screens.en.oldRun);
    await page.locator("#mode-continue").click();
    expect(await getRun(page)).toEqual(oldRun);

    await page.goto("./?lang=zh-TW");
    await expect(page.locator("#mode-continue-info")).toContainText(screens["zh-TW"].oldRun);
    expect(await page.evaluate(() => localStorage.getItem("gk:lang"))).toBe("zh-TW");
    await page.goto("./?lang=de");
    await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
    await page.locator("#mode-continue").click();
    expect(await getRun(page)).toEqual(oldRun);
  } finally {
    await context.close();
  }
});

test("the browser's non-Chinese locale selects English when storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "language", { value: "fr-CA" });
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Blocked", "SecurityError"); } });
  });
  await page.goto("./");
  await expect(page.locator("#mode-menu-sub")).toHaveText(screens.en.subtitle);
  await page.goto("./?lang=zh-TW");
  await expect(page.locator("#mode-menu-sub")).toHaveText(screens["zh-TW"].subtitle);
});

test("the deployed worker replaces v1's broken shell and boots offline in either language", async ({ browser }) => {
  const output = mkdtempSync(join(tmpdir(), "merge10-worker-"));
  let deployed = false;
  const oldScript = readFileSync("tests/e2e/fixtures/sw-v1.js");
  const oldPage = `<!doctype html><html><head><title>Old release</title>
    <script type="module" src="/merge10/assets/removed-v1.js"></script></head>
    <body><script>window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));</script></body></html>`;
  const types: Record<string, string> = { html: "text/html", js: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png" };
  const server = createServer((req, res) => {
    const pathname = new URL(req.url!, "http://localhost").pathname;
    let file = pathname.replace(/^\/merge10\//, "");
    if (!file) file = "index.html";
    const type = types[file.split(".").pop()!];
    try {
      const content = !deployed && file === "index.html" ? oldPage :
        !deployed && file === "sw.js" ? oldScript :
        !deployed && file === "assets/removed-v1.js" ? "/* v1 bundle */" :
        readFileSync(join(output, file));
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(content);
    } catch {
      res.writeHead(404).end();
    }
  });
  try {
    execFileSync(process.execPath, [resolve("node_modules/vite/bin/vite.js"), "build", "--outDir", output], { stdio: "pipe" });
    await new Promise<void>((done, fail) => {
      server.once("error", fail);
      server.listen(0, "127.0.0.1", () => done());
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing test server address");
    const base = `http://127.0.0.1:${address.port}/merge10/`;
    const context = await browser.newContext({ locale: "en-US" });
    try {
      const page = await context.newPage();
      await page.goto(base);
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        await caches.open("unrelated-game-v4");
        localStorage.setItem("mathMerge10BestScore", "456");
        localStorage.setItem("gk:lang", "zh-TW");
      });
      await page.reload();
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await expect(page).toHaveTitle("Old release");

      deployed = true;
      const oldAssetNotFound = page.waitForResponse((res) => res.url().endsWith("removed-v1.js") && res.status() === 404);
      await page.reload();
      await oldAssetNotFound;
      await expect(page.locator("#mode-menu-sub")).toHaveText(screens["zh-TW"].subtitle);
      expect(await page.evaluate(() => caches.keys())).toEqual(expect.arrayContaining(["math-merge-10-v2", "unrelated-game-v4"]));
      expect(await page.evaluate(() => caches.has("math-merge-10-v1"))).toBe(false);
      expect(await page.evaluate(() => localStorage.getItem("mathMerge10BestScore"))).toBe("456");

      await context.setOffline(true);
      for (const lang of ["en", "zh-TW"] as const) {
        await page.goto(`${base}?lang=${lang}`);
        await expect(page.locator("#mode-menu-sub")).toHaveText(screens[lang].subtitle);
      }
    } finally {
      await context.close();
    }
  } finally {
    await new Promise<void>((done) => server.close(() => done()));
    rmSync(output, { recursive: true, force: true });
  }
});
