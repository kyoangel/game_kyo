/**
 * Captures commercial-grade CrazyGames store media for Chrono Rush:
 * - 5 real 1920x1080 gameplay screenshots -> dist/store/chrono-rush/screenshots/
 * - 3 full-bleed Store Cover PNGs (zero letterbox bars) -> games/chrono-rush/store/
 * - 2 CrazyGames preview videos (1920x1080 landscape + 1080x1620 portrait, <= 19.9s, 60fps, with real 16-bit BGM!)
 *   -> dist/store/chrono-rush/video-landscape-1920x1080.mp4 & video-portrait-1080x1620.mp4
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..', '..');
const GAME_DIR = resolve(__dirname, '..');
const STORE_DIR = join(GAME_DIR, 'store');
const DIST_STORE_DIR = join(ROOT, 'dist', 'store', 'chrono-rush');
const SHOT_DIR = join(DIST_STORE_DIR, 'screenshots');
const BGM_OVERWORLD = join(GAME_DIR, 'public', 'assets', 'audio', 'music-normal.mp3');

mkdirSync(STORE_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });

const PORT = 5192;
const URL = `http://localhost:${PORT}/?clean=1`;

function upscaleTo(src, dst, w, h, cropCover = false) {
  const vf = cropCover
    ? `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`
    : `scale=${w}:${h}:flags=lanczos`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', vf, dst], { stdio: 'inherit' });
}

async function waitForCanvasReady(page, extraMs = 1400) {
  await page.waitForSelector('canvas', { timeout: 15000 });
  await page.waitForTimeout(extraMs);
}

async function run() {
  console.log('Serving CrazyGames build for clean store capture (no Support/DEV buttons)...');
  rmSync(SHOT_DIR, { recursive: true, force: true });
  mkdirSync(SHOT_DIR, { recursive: true });
  const serveDir = join(ROOT, 'dist', 'portals', 'crazygames', 'chrono-rush');
  const server = spawn(process.execPath, [join(ROOT, 'scripts', 'serve-static.ts'), serveDir, String(PORT)], {
    cwd: ROOT,
    stdio: 'ignore',
  });

  const workDir = mkdtempSync(join(tmpdir(), 'cr-media-'));
  const browser = await chromium.launch();

  try {
    // Wait for Vite server ready
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(URL);
        if (res.ok) break;
      } catch {
        /* wait */
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    // ---- PASS 1: 5 High-Res Gameplay Screenshots + Full-Bleed Store Covers ----
    console.log('Capturing 5 gameplay screenshots + store covers...');
    const shotCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
    const page = await shotCtx.newPage();
    await page.goto(URL);
    await waitForCanvasReady(page, 1800);

    const rawTitle = join(workDir, 'raw-title.png');
    await page.screenshot({ path: rawTitle });
    upscaleTo(rawTitle, join(SHOT_DIR, '01-title.png'), 1920, 1080);

    // Also render full-bleed Store Covers from real upgraded 16-bit Title Screen (zero black/solid bars!)
    upscaleTo(rawTitle, join(STORE_DIR, 'landscape-1920x1080.png'), 1920, 1080, true);
    upscaleTo(rawTitle, join(STORE_DIR, 'square-800x800.png'), 800, 800, true);
    upscaleTo(rawTitle, join(STORE_DIR, 'portrait-800x1200.png'), 800, 1200, true);

    // Visit Camp screen for screenshot 05
    await page.mouse.click(640, 425); // CAMP button on Title screen
    await page.waitForTimeout(900);
    const rawCamp = join(workDir, 'raw-camp.png');
    await page.screenshot({ path: rawCamp });
    upscaleTo(rawCamp, join(SHOT_DIR, '05-camp.png'), 1920, 1080);
    // Click RUSH AGAIN! top-right button to start run
    await page.mouse.click(1164, 45);
    await page.waitForTimeout(1900); // Let episode title card fade so overworld screenshot is crystal clear!

    // Run right & dash-slash into Slimes/Goblins for screenshot 02
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(550);
    await page.keyboard.press('Space');
    await page.waitForTimeout(240);
    const rawCombat = join(workDir, 'raw-combat.png');
    await page.screenshot({ path: rawCombat });
    upscaleTo(rawCombat, join(SHOT_DIR, '02-overworld-combat.png'), 1920, 1080);
    await page.keyboard.up('KeyD');

    // Run left slightly into Oakvale Village (x=185, y=480) for screenshot 03
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(1150);
    await page.keyboard.up('KeyA');
    await page.waitForTimeout(350);
    const rawVillage = join(workDir, 'raw-village.png');
    await page.screenshot({ path: rawVillage });
    upscaleTo(rawVillage, join(SHOT_DIR, '03-village.png'), 1920, 1080);
    // Buy Weapon polish & leave village
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(150);
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);

    // Sprint all the way right to the Demon Castle (x=1690, y=480) to capture Boss Throne Room!
    await page.keyboard.down('KeyD');
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(550);
      await page.keyboard.press('Space');
    }
    await page.waitForTimeout(900);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(450);
    // Dash-slash toward Boss!
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(350);
    await page.keyboard.press('Space');
    await page.waitForTimeout(180);
    const rawBoss = join(workDir, 'raw-boss.png');
    await page.screenshot({ path: rawBoss });
    upscaleTo(rawBoss, join(SHOT_DIR, '04-boss-battle.png'), 1920, 1080);
    await page.keyboard.up('KeyD');
    await shotCtx.close();

    // ---- PASS 2: Record Action-Packed ~18s Gameplay Trailer Video ----
    console.log('Recording 18s action gameplay trailer...');
    const recCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      locale: 'en-US',
      recordVideo: { dir: workDir, size: { width: 1280, height: 720 } },
    });
    const recPage = await recCtx.newPage();
    const t0 = Date.now();
    await recPage.goto(URL);
    await waitForCanvasReady(recPage, 1800);
    const startAt = Math.max(0, (Date.now() - t0) / 1000 - 1.2);

    // Click center-top to start game
    await recPage.mouse.click(640, 260);
    await recPage.waitForTimeout(900);

    // Phase 1: Sprint right, weave & dash-slash monsters through Zones 1-3 (8s)
    await recPage.keyboard.down('KeyD');
    await recPage.waitForTimeout(600);
    await recPage.keyboard.press('Space');
    await recPage.waitForTimeout(700);
    await recPage.keyboard.down('KeyW');
    await recPage.waitForTimeout(550);
    await recPage.keyboard.up('KeyW');
    await recPage.keyboard.press('Space');
    await recPage.waitForTimeout(750);
    await recPage.keyboard.down('KeyS');
    await recPage.waitForTimeout(500);
    await recPage.keyboard.up('KeyS');
    await recPage.keyboard.press('Space');
    await recPage.waitForTimeout(900);
    await recPage.keyboard.press('Space');
    await recPage.waitForTimeout(1100);
    await recPage.keyboard.press('Space');
    await recPage.waitForTimeout(1200);
    await recPage.keyboard.up('KeyD');

    // Phase 2: Boss Throne Room combat — jump over fireballs + dash-slash Boss! (~8s)
    for (let i = 0; i < 6; i++) {
      await recPage.keyboard.down('KeyD');
      await recPage.waitForTimeout(420);
      await recPage.keyboard.press('KeyW');
      await recPage.waitForTimeout(220);
      await recPage.keyboard.press('Space');
      await recPage.waitForTimeout(500);
      await recPage.keyboard.up('KeyD');
      await recPage.waitForTimeout(180);
    }

    const videoObj = recPage.video();
    await recCtx.close();
    if (!videoObj) throw new Error('Playwright produced no video');
    const rawWebm = await videoObj.path();

    // Encode BOTH CrazyGames preview formats (1920x1080 landscape + 1080x1620 portrait) with real 16-bit BGM!
    const maxSec = 19.5;
    const fadeStart = (maxSec - 0.6).toFixed(1);
    const hasBgm = existsSync(BGM_OVERWORLD);

    const encodeVideo = (outPath, w, h, blurredPortrait) => {
      const vf = blurredPortrait
        ? `[0:v]fps=60,split[a][b];[b]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=30:3,eq=brightness=-0.15[bg];[a]scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,fade=t=out:st=${fadeStart}:d=0.6,format=yuv420p[v]`
        : `[0:v]fps=60,scale=${w}:${h}:flags=lanczos,fade=t=out:st=${fadeStart}:d=0.6,format=yuv420p[v]`;

      const args = [
        '-v', 'error', '-y',
        '-ss', startAt.toFixed(2), '-i', rawWebm,
        ...(hasBgm ? ['-stream_loop', '-1', '-i', BGM_OVERWORLD] : []),
        '-t', String(maxSec),
        '-filter_complex', vf,
        '-map', '[v]',
        ...(hasBgm ? ['-map', '1:a', '-af', `afade=t=in:st=0:d=0.4,afade=t=out:st=${fadeStart}:d=0.6`, '-c:a', 'aac', '-b:a', '128k', '-shortest'] : ['-an']),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart',
        outPath,
      ];
      execFileSync('ffmpeg', args, { stdio: 'inherit' });
    };

    const outLandscape = join(DIST_STORE_DIR, 'video-landscape-1920x1080.mp4');
    const outPortrait = join(DIST_STORE_DIR, 'video-portrait-1080x1620.mp4');
    console.log('Encoding 1920x1080 landscape trailer...');
    encodeVideo(outLandscape, 1920, 1080, false);
    console.log('Encoding 1080x1620 portrait trailer...');
    encodeVideo(outPortrait, 1080, 1620, true);

    console.log('All store covers, 5 screenshots, and 2 trailers generated successfully!');
  } finally {
    await browser.close();
    server.kill();
    rmSync(workDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
