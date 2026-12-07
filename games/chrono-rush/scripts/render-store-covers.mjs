/**
 * Renders 3 bespoke, purpose-composed 16-bit Pixel Key Art store covers for Chrono Rush:
 * - games/chrono-rush/store/landscape-1920x1080.png (16:9)
 * - games/chrono-rush/store/square-800x800.png (1:1 — tightly framed Hero vs Demon Lord clash!)
 * - games/chrono-rush/store/portrait-800x1200.png (2:3 — vertical poster composition!)
 * - games/chrono-rush/public/cover.svg (matching 16-bit key art for website lobby & preview!)
 *
 * Uses the game's ACTUAL 16-bit pixel sprites rendered razor-sharp (nearest-neighbor)
 * over dramatic twilight sky, crescent moon, arcane clock dial, parallax mountains,
 * cobblestone road, sword slash arcs, fireflies, and beveled metallic CHRONO RUSH logo.
 * ZERO game UI buttons, ZERO cropping, ZERO letterbox bars.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = resolve(__dirname, '..');
const STORE_DIR = join(GAME_DIR, 'store');
const PUBLIC_DIR = join(GAME_DIR, 'public');
mkdirSync(STORE_DIR, { recursive: true });

// Exact 16-bit pixel sprites from src/pixelArt.ts (Hero with Excalibur-style golden blade, Demon Lord, Castle, Village, Slime, Goblin)
const SPRITES = {
  hero: {
    palette: {
      K: '#120d1d', H: '#ffd94a', h: '#d99a1e', S: '#ffcca8',
      B: '#2563eb', b: '#1d4ed8', R: '#ef4444', r: '#b91c1c',
      W: '#f8fafc', G: '#38bdf8', Y: '#facc15', D: '#5c3a21',
    },
    grid: [
      '................',
      '.....KKKKK......',
      '....KHHHHHK...KW',
      '...KHHHHHHhK.KWG',
      '...KSSKSSKSKKWG.',
      '...KSSSSSSSKWG..',
      '.KRRKBBBBBYK....',
      'KRRrKBBYBBK.....',
      '.KrrKbbbbbK.....',
      '..KKKbb..bbK....',
      '...KDDK..KDDK...',
      '...KKK....KKK...',
    ],
  },
  demon: {
    palette: {
      K: '#0b0614', P: '#9333ea', p: '#581c87', H: '#f8fafc',
      R: '#f43f5e', Y: '#facc15', O: '#f97316', D: '#7f1d1d',
    },
    grid: [
      '..KK............KK..',
      '.KHHK..KKKKKK..KHHK.',
      '..KHHKKPPPPPPKKHHK..',
      '...KKKPPYYYYPPKKK...',
      '....KPPPPPPPPPPK....',
      '....KPPRRPPPRRPK....',
      '...KPPPPPPPPPPPPK...',
      'K..KPPppPPPPppPPK..K',
      'KO.KPPpPPPPPPpPPK.DK',
      'KOYKKPPPPPPPPPPKKDDK',
      '.KOYKPPpPPPPpPPKDDDK',
      '..KKKPPPPPPPPPPKDDK.',
      '....KppPPPPPPppKKK..',
      '....KppKK..KKppK....',
      '...KppK......KppK...',
      '...KKK........KKK...',
    ],
  },
  castle: {
    palette: {
      K: '#09050f', S: '#312e81', s: '#1e1b4b', D: '#4c1d95',
      R: '#f43f5e', O: '#fb923c', Y: '#facc15',
    },
    grid: [
      '.KK...KK....KK...KK.',
      '.KSK.KSSK..KSSK.KSK.',
      '.KSSKKSSKKKKSSKKSSK.',
      '.KSSSSSSSSSSSSSSSSK.',
      '.KssKSSSKRRKSSSKssK.',
      '.KssKSSSKSSKSSSKssK.',
      '.KSSSSSSSSSSSSSSSSK.',
      '.KssKDDKYYYYKDDKssK.',
      '.KssKDDKOOOOOKDKssK.',
      '.KssKDDKRRRRRKDKssK.',
      '.KKKKKKKKKKKKKKKKKK.',
    ],
  },
  village: {
    palette: {
      K: '#120d1d', R: '#dc2626', r: '#991b1b', W: '#fef3c7',
      w: '#e2e8f0', D: '#78350f', Y: '#facc15', G: '#16a34a',
    },
    grid: [
      '......KKKKKK......',
      '....KKRRRRRRKK....',
      '..KKRRrRRRRrRRKK..',
      '.KRRRRRRRRRRRRRRK.',
      'KKKKKKKKKKKKKKKKKK',
      '..KWWWWWWWWWWWWK..',
      '..KWWYYKDDKYYWWK..',
      '..KWWYYKDDKYYWWK..',
      '..KwwwwKDDKwwwwK..',
      '.GKKKKKKKKKKKKKKG.',
    ],
  },
  slime: {
    palette: { K: '#0f291e', G: '#22c55e', L: '#86efac', D: '#15803d', W: '#ffffff' },
    grid: [
      '.....KKKKKK.....',
      '...KKGGGGGGKK...',
      '..KGGLLGGGGGGK..',
      '.KGGLWGGGGGGGGK.',
      '.KGGGGKGGGKGGGK.',
      'KGGGGGKGGGKGGGGK',
      'KGGGGGGGGGGGGGGK',
      'KGDDDDDDDDDDDDGK',
      '.KKKKKKKKKKKKKK.',
    ],
  },
  goblin: {
    palette: { K: '#141118', G: '#4ade80', g: '#16a34a', R: '#ef4444', L: '#92400e', l: '#78350f', W: '#cbd5e1', B: '#713f12' },
    grid: [
      '....KKKKKK...KW.',
      'K..KGGGGGGK..KWW',
      'KKKGGGRGGRGK..KB',
      '.KKGggggggGK..KB',
      '...KLLLLLLK..KB.',
      '..KGLlLLlLGKKB..',
      '..K.KLLLLK.KB...',
      '....KllllK......',
      '...Kgg..ggK.....',
      '...KKK..KKK.....',
    ],
  },
};

function buildHtml(variant, w, h) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body { margin: 0; padding: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: #0d061f; }
  canvas { display: block; width: ${w}px; height: ${h}px; }
</style>
</head>
<body>
<canvas id="c" width="${w}" height="${h}"></canvas>
<script>
const SPRITES = ${JSON.stringify(SPRITES)};
const W = ${w}, H = ${h}, VARIANT = ${JSON.stringify(variant)};
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

function drawPixelSprite(sprite, cx, cy, pxScale, opts = {}) {
  const { flipX = false, alpha = 1, tint = null, glow = null } = opts;
  const rows = sprite.grid.length;
  const cols = sprite.grid[0].length;
  const sw = cols * pxScale;
  const sh = rows * pxScale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  if (glow) {
    ctx.shadowColor = glow.color;
    ctx.shadowBlur = glow.blur;
  }
  ctx.translate(cx, cy);
  if (flipX) ctx.scale(-1, 1);
  const ox = -sw / 2;
  const oy = -sh / 2;
  for (let y = 0; y < rows; y++) {
    const row = sprite.grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = tint || sprite.palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(ox + x * pxScale), Math.round(oy + y * pxScale), Math.ceil(pxScale), Math.ceil(pxScale));
    }
  }
  ctx.restore();
}

function drawArcaneClock(cx, cy, r, alpha = 0.24) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Outer celestial halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.35);
  halo.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
  halo.addColorStop(0.6, 'rgba(250, 204, 21, 0.22)');
  halo.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Concentric glowing clock rings
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(4, r * 0.032);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = Math.max(2, r * 0.015);
  ctx.setLineDash([r * 0.09, r * 0.06]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 12 hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const inner = i % 3 === 0 ? r * 0.68 : r * 0.76;
    ctx.strokeStyle = i % 3 === 0 ? '#fef08a' : '#7dd3fc';
    ctx.lineWidth = i % 3 === 0 ? Math.max(4, r * 0.025) : Math.max(2, r * 0.012);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r * 0.92), cy + Math.sin(a) * (r * 0.92));
    ctx.stroke();
  }

  // Clock hands pointing urgently near 12
  ctx.strokeStyle = '#fef9c3';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(6, r * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - r * 0.14, cy - r * 0.56);
  ctx.stroke();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(4, r * 0.026);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * 0.48, cy - r * 0.24);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMoon(cx, cy, r) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 3.2);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
  g.addColorStop(0.5, 'rgba(254, 240, 138, 0.09)');
  g.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#170a36';
  ctx.beginPath();
  ctx.arc(cx + r * 0.38, cy - r * 0.14, r * 0.86, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSlashArc(cx, cy, radius, startAng, endAng, thickness, color1, color2) {
  ctx.save();
  ctx.shadowColor = color1;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = color1;
  ctx.lineWidth = thickness;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();

  ctx.strokeStyle = color2;
  ctx.lineWidth = thickness * 0.45;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng + 0.08, endAng - 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawSparkle(x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.28, y - size * 0.28);
  ctx.lineTo(x + size, y);
  ctx.lineTo(x + size * 0.28, y + size * 0.28);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.28, y + size * 0.28);
  ctx.lineTo(x - size, y);
  ctx.lineTo(x - size * 0.28, y - size * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTitleLogo(cx, cy, scale, stacked = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle heroic warm glow behind logo
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 360);
  g.addColorStop(0, 'rgba(250, 204, 21, 0.3)');
  g.addColorStop(0.55, 'rgba(244, 63, 94, 0.12)');
  g.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-420, -180, 840, 360);

  if (!stacked) {
    // Diagonal glowing sword blade behind wide title
    ctx.save();
    ctx.rotate(-0.1);
    ctx.fillStyle = '#09050f';
    ctx.fillRect(-360, -14, 720, 28);
    const bl = ctx.createLinearGradient(-350, 0, 350, 0);
    bl.addColorStop(0, '#94a3b8');
    bl.addColorStop(0.5, '#ffffff');
    bl.addColorStop(1, '#38bdf8');
    ctx.fillStyle = bl;
    ctx.fillRect(-348, -7, 696, 14);
    ctx.restore();

    // Chrono Clock Emblem on left (clear breathing room before "C")
    const ex = -418, ey = 0;
    ctx.beginPath(); ctx.arc(ex, ey, 54, 0, Math.PI * 2);
    ctx.fillStyle = '#09050f'; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = '#38bdf8'; ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#13092b'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#facc15'; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex, ey - 22); ctx.moveTo(ex, ey); ctx.lineTo(ex + 18, ey + 10); ctx.stroke();

    // Metallic beveled "CHRONO RUSH"
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 94px "Arial Black", "Trebuchet MS", system-ui, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 22; ctx.strokeStyle = '#09050f'; ctx.strokeText('CHRONO RUSH', 58, 10);
    ctx.lineWidth = 15; ctx.strokeStyle = '#2e1065'; ctx.strokeText('CHRONO RUSH', 58, 2);
    const tg = ctx.createLinearGradient(0, -48, 0, 52);
    tg.addColorStop(0, '#fef9c3');
    tg.addColorStop(0.42, '#facc15');
    tg.addColorStop(0.78, '#f59e0b');
    tg.addColorStop(1, '#d97706');
    ctx.fillStyle = tg;
    ctx.fillText('CHRONO RUSH', 58, 2);

    // Subtitle ribbon
    ctx.fillStyle = 'rgba(15, 7, 38, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-240, 68, 560, 42, 21); ctx.fill(); ctx.stroke();
    ctx.font = '800 21px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('BEAT THE CLOCK  •  SLAY THE DEMON LORD', 40, 90);
  } else {
    // Stacked 2-line poster logo ("CHRONO" over "RUSH") + centered clock crest above
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Top mini clock crest
    const ey = -112;
    ctx.beginPath(); ctx.arc(0, ey, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#09050f'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#38bdf8'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, ey, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#13092b'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#facc15'; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, ey); ctx.lineTo(0, ey - 14); ctx.moveTo(0, ey); ctx.lineTo(12, ey + 6); ctx.stroke();

    const drawWord = (txt, y, size) => {
      ctx.font = '900 ' + size + 'px "Arial Black", "Trebuchet MS", system-ui, sans-serif';
      ctx.lineWidth = 22; ctx.strokeStyle = '#09050f'; ctx.strokeText(txt, 0, y + 8);
      ctx.lineWidth = 14; ctx.strokeStyle = '#2e1065'; ctx.strokeText(txt, 0, y);
      const tg = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
      tg.addColorStop(0, '#fef9c3');
      tg.addColorStop(0.45, '#facc15');
      tg.addColorStop(0.8, '#f59e0b');
      tg.addColorStop(1, '#d97706');
      ctx.fillStyle = tg;
      ctx.fillText(txt, 0, y);
    };
    drawWord('CHRONO', -30, 96);
    drawWord('RUSH', 62, 108);

    ctx.fillStyle = 'rgba(15, 7, 38, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(-245, 128, 490, 38, 19); ctx.fill(); ctx.stroke();
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('BEAT THE CLOCK • SLAY THE DEMON LORD', 0, 148);
  }
  ctx.restore();
}

function drawTwilightSky(horizonY) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#0d0622');
  sky.addColorStop(0.32, '#1f0e49');
  sky.addColorStop(0.68, '#4c1d57');
  sky.addColorStop(1, '#9a3412');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY + 4);

  // Subtle retro 16-bit sky banding
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < horizonY; y += 24) ctx.fillRect(0, y, W, 6);

  // Twinkling pixel stars
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 43) % W);
    const sy = ((i * 89 + 29) % Math.round(horizonY * 0.72));
    const sz = i % 4 === 0 ? 5 : 3;
    ctx.fillStyle = i % 3 === 0 ? '#bae6fd' : '#fef08a';
    ctx.globalAlpha = 0.4 + (i % 5) * 0.12;
    ctx.fillRect(sx, sy, sz, sz);
  }
  ctx.globalAlpha = 1;
}

function drawMountains(horizonY) {
  // Far ridge
  ctx.fillStyle = '#18103c';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const farPts = [
    [0.0, 0.78], [0.14, 0.42], [0.28, 0.72], [0.46, 0.34], [0.62, 0.68], [0.80, 0.38], [0.94, 0.66], [1.0, 0.56],
  ];
  for (const [fx, fy] of farPts) ctx.lineTo(W * fx, horizonY * fy + horizonY * 0.22);
  ctx.lineTo(W, horizonY);
  ctx.closePath();
  ctx.fill();

  // Mid ridge
  ctx.fillStyle = '#231652';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const midPts = [
    [0.0, 0.84], [0.18, 0.56], [0.36, 0.80], [0.54, 0.50], [0.72, 0.78], [0.88, 0.52], [1.0, 0.76],
  ];
  for (const [fx, fy] of midPts) ctx.lineTo(W * fx, horizonY * fy + horizonY * 0.22);
  ctx.lineTo(W, horizonY);
  ctx.closePath();
  ctx.fill();
}

function drawPixelGrassGround(horizonY) {
  const gg = ctx.createLinearGradient(0, horizonY, 0, H);
  gg.addColorStop(0, '#1e6b36');
  gg.addColorStop(0.55, '#14532d');
  gg.addColorStop(1, '#0c351e');
  ctx.fillStyle = gg;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // 16-bit pixel grass tile texture tufts
  const tile = 32;
  for (let y = Math.floor(horizonY); y < H; y += tile) {
    for (let x = 0; x < W; x += tile) {
      if (((x / tile) + (y / tile)) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(x, y, tile, tile);
      }
      if ((x * 7 + y * 13) % 5 === 0) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(x + 8, y + 10, 6, 6);
        ctx.fillRect(x + 14, y + 6, 6, 6);
      }
    }
  }
  ctx.fillStyle = 'rgba(9, 5, 15, 0.45)';
  ctx.fillRect(0, horizonY, W, 8);
}

// ============================================================================
// VARIANT 1: LANDSCAPE 1920x1080 (16:9)
// ============================================================================
if (VARIANT === 'landscape') {
  const horizonY = Math.round(H * 0.64);
  drawTwilightSky(horizonY);
  drawMoon(W * 0.13, H * 0.24, 52);
  drawArcaneClock(W * 0.5, H * 0.48, 290, 0.28);

  // Crimson castle horizon glow
  const cg = ctx.createRadialGradient(W * 0.84, horizonY - 40, 30, W * 0.84, horizonY - 40, 360);
  cg.addColorStop(0, 'rgba(244, 63, 94, 0.48)');
  cg.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(W * 0.5, 0, W * 0.5, H);

  drawMountains(horizonY);
  drawPixelGrassGround(horizonY);

  // Winding cobblestone road from left village to right Demon Castle
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, H * 0.86);
  ctx.quadraticCurveTo(W * 0.35, H * 0.78, W * 0.62, H * 0.82);
  ctx.quadraticCurveTo(W * 0.82, H * 0.84, W + 40, H * 0.72);
  ctx.lineWidth = 112; ctx.strokeStyle = '#09050f'; ctx.stroke();
  ctx.lineWidth = 96; ctx.strokeStyle = '#92400e'; ctx.stroke();
  ctx.lineWidth = 62; ctx.strokeStyle = '#d97706'; ctx.stroke();
  ctx.restore();

  // Left cozy pixel village + Right towering Demon Castle
  drawPixelSprite(SPRITES.village, W * 0.12, horizonY - 22, 13);
  drawPixelSprite(SPRITES.castle, W * 0.85, horizonY - 90, 21, { glow: { color: '#f43f5e', blur: 36 } });

  // Ground shadows
  ctx.fillStyle = 'rgba(9, 5, 15, 0.48)';
  ctx.beginPath(); ctx.ellipse(W * 0.32, H * 0.84, 105, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(W * 0.71, H * 0.82, 125, 30, 0, 0, Math.PI * 2); ctx.fill();

  // Hero dash afterimages + Hero dashing forward!
  drawPixelSprite(SPRITES.hero, W * 0.21, H * 0.73, 18, { alpha: 0.22, tint: '#38bdf8' });
  drawPixelSprite(SPRITES.hero, W * 0.265, H * 0.73, 18, { alpha: 0.42, tint: '#7dd3fc' });
  drawPixelSprite(SPRITES.hero, W * 0.32, H * 0.73, 19, { glow: { color: '#facc15', blur: 24 } });

  // Blazing sword slash arc between Hero & Demon Lord
  drawSlashArc(W * 0.44, H * 0.71, 165, -0.85, 0.85, 26, '#38bdf8', '#fef9c3');
  drawSlashArc(W * 0.46, H * 0.71, 130, -0.65, 0.65, 16, '#facc15', '#ffffff');

  // Flanking Slime & Goblin
  drawPixelSprite(SPRITES.slime, W * 0.51, H * 0.88, 9);
  drawPixelSprite(SPRITES.goblin, W * 0.58, H * 0.84, 11, { flipX: true });

  // Menacing horned Demon Lord facing Hero!
  drawPixelSprite(SPRITES.demon, W * 0.71, H * 0.68, 19, { flipX: true, glow: { color: '#f43f5e', blur: 34 } });

  // Action sparkles & embers
  drawSparkle(W * 0.50, H * 0.64, 38, '#fef08a');
  drawSparkle(W * 0.45, H * 0.55, 22, '#38bdf8');
  drawSparkle(W * 0.56, H * 0.74, 24, '#f43f5e');
  drawSparkle(W * 0.22, H * 0.58, 18, '#fef08a');

  // Bold metallic CHRONO RUSH Title Logo at top center
  drawTitleLogo(W * 0.5, H * 0.19, 1.38, false);
}

// ============================================================================
// VARIANT 2: SQUARE 800x800 (1:1 — Tightly Framed Epic Clash!)
// ============================================================================
if (VARIANT === 'square') {
  const horizonY = Math.round(H * 0.68);
  drawTwilightSky(horizonY);
  drawMoon(W * 0.14, H * 0.34, 30);
  drawArcaneClock(W * 0.5, H * 0.53, 215, 0.32);

  // Crimson clash aura
  const cg = ctx.createRadialGradient(W * 0.5, H * 0.64, 20, W * 0.5, H * 0.64, 340);
  cg.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
  cg.addColorStop(0.5, 'rgba(244, 63, 94, 0.24)');
  cg.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, W, H);

  drawMountains(horizonY);
  // Demon Castle silhouetted heroically in upper-center background
  drawPixelSprite(SPRITES.castle, W * 0.54, horizonY - 62, 16, { alpha: 0.92, glow: { color: '#f43f5e', blur: 28 } });
  drawPixelGrassGround(horizonY);

  // Road sweeping across foreground
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, H * 0.88);
  ctx.quadraticCurveTo(W * 0.5, H * 0.78, W + 20, H * 0.86);
  ctx.lineWidth = 86; ctx.strokeStyle = '#09050f'; ctx.stroke();
  ctx.lineWidth = 72; ctx.strokeStyle = '#92400e'; ctx.stroke();
  ctx.lineWidth = 44; ctx.strokeStyle = '#d97706'; ctx.stroke();
  ctx.restore();

  // Ground shadows
  ctx.fillStyle = 'rgba(9, 5, 15, 0.5)';
  ctx.beginPath(); ctx.ellipse(W * 0.28, H * 0.86, 86, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(W * 0.73, H * 0.85, 98, 24, 0, 0, Math.PI * 2); ctx.fill();

  // Hero leaping/dashing from bottom-left
  drawPixelSprite(SPRITES.hero, W * 0.16, H * 0.74, 14, { alpha: 0.28, tint: '#38bdf8' });
  drawPixelSprite(SPRITES.hero, W * 0.27, H * 0.74, 15, { glow: { color: '#facc15', blur: 22 } });

  // Explosive center sword slash clash!
  drawSlashArc(W * 0.43, H * 0.71, 118, -0.9, 0.9, 20, '#38bdf8', '#fef9c3');
  drawSlashArc(W * 0.45, H * 0.71, 92, -0.7, 0.7, 12, '#facc15', '#ffffff');

  // Demon Lord clashing on bottom-right!
  drawPixelSprite(SPRITES.demon, W * 0.73, H * 0.70, 14.5, { flipX: true, glow: { color: '#f43f5e', blur: 30 } });

  // Center clash sparks
  drawSparkle(W * 0.50, H * 0.67, 34, '#fef08a');
  drawSparkle(W * 0.47, H * 0.57, 20, '#38bdf8');
  drawSparkle(W * 0.55, H * 0.78, 20, '#f43f5e');

  // Bold CHRONO RUSH wide logo cleanly inside top third
  drawTitleLogo(W * 0.5, H * 0.17, 0.76, false);
}

// ============================================================================
// VARIANT 3: PORTRAIT 800x1200 (2:3 — Dramatic Vertical Poster!)
// ============================================================================
if (VARIANT === 'portrait') {
  const horizonY = Math.round(H * 0.66);
  drawTwilightSky(horizonY);
  drawMoon(W * 0.18, H * 0.34, 46);
  drawArcaneClock(W * 0.5, H * 0.47, 265, 0.34);

  // Crimson aura behind Demon Lord & Castle
  const cg = ctx.createRadialGradient(W * 0.52, H * 0.52, 30, W * 0.52, H * 0.52, 360);
  cg.addColorStop(0, 'rgba(244, 63, 94, 0.46)');
  cg.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, W, H);

  drawMountains(horizonY);
  // Towering Demon Castle in center-upper background
  drawPixelSprite(SPRITES.castle, W * 0.52, horizonY - 96, 22, { glow: { color: '#f43f5e', blur: 32 } });
  drawPixelGrassGround(horizonY);

  // Winding vertical perspective road from bottom-left up toward Castle gate!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W * 0.18, H + 40);
  ctx.quadraticCurveTo(W * 0.62, H * 0.86, W * 0.52, horizonY + 10);
  ctx.lineWidth = 130; ctx.strokeStyle = '#09050f'; ctx.stroke();
  ctx.lineWidth = 110; ctx.strokeStyle = '#92400e'; ctx.stroke();
  ctx.lineWidth = 68; ctx.strokeStyle = '#d97706'; ctx.stroke();
  ctx.restore();

  // Cozy village tucked on far left horizon
  drawPixelSprite(SPRITES.village, W * 0.16, horizonY + 12, 10);

  // Menacing horned Demon Lord hovering right above the castle gate!
  drawPixelSprite(SPRITES.demon, W * 0.56, H * 0.51, 16.5, { flipX: true, glow: { color: '#f43f5e', blur: 36 } });

  // Ground shadow for foreground Hero
  ctx.fillStyle = 'rgba(9, 5, 15, 0.52)';
  ctx.beginPath(); ctx.ellipse(W * 0.36, H * 0.90, 108, 28, 0, 0, Math.PI * 2); ctx.fill();

  // Hero charging heroically upward-right in foreground!
  drawPixelSprite(SPRITES.hero, W * 0.22, H * 0.84, 17, { alpha: 0.25, tint: '#38bdf8' });
  drawPixelSprite(SPRITES.hero, W * 0.34, H * 0.81, 18.5, { glow: { color: '#facc15', blur: 26 } });

  // Blazing upward sword slash arc toward the Demon Lord!
  drawSlashArc(W * 0.49, H * 0.72, 145, -1.35, 0.45, 22, '#38bdf8', '#fef9c3');
  drawSlashArc(W * 0.51, H * 0.72, 112, -1.15, 0.25, 13, '#facc15', '#ffffff');

  // Flanking Slime & Goblin on bottom-right
  drawPixelSprite(SPRITES.slime, W * 0.77, H * 0.91, 9.5);
  drawPixelSprite(SPRITES.goblin, W * 0.80, H * 0.78, 11, { flipX: true });

  // Sparkles & embers
  drawSparkle(W * 0.55, H * 0.67, 36, '#fef08a');
  drawSparkle(W * 0.30, H * 0.64, 22, '#38bdf8');
  drawSparkle(W * 0.72, H * 0.44, 24, '#f43f5e');

  // Stacked 2-line poster logo at top!
  drawTitleLogo(W * 0.5, H * 0.165, 1.05, true);
}
</script>
</body>
</html>`;
}

async function run() {
  const browser = await chromium.launch();
  try {
    const targets = [
      { variant: 'landscape', w: 1920, h: 1080, file: join(STORE_DIR, 'landscape-1920x1080.png') },
      { variant: 'square', w: 800, h: 800, file: join(STORE_DIR, 'square-800x800.png') },
      { variant: 'portrait', w: 800, h: 1200, file: join(STORE_DIR, 'portrait-800x1200.png') },
    ];

    let landscapeBuf = null;
    for (const t of targets) {
      const page = await browser.newPage({ viewport: { width: t.w, height: t.h } });
      await page.setContent(buildHtml(t.variant, t.w, t.h));
      const buf = await page.screenshot({ type: 'png' });
      writeFileSync(t.file, buf);
      if (t.variant === 'landscape') landscapeBuf = buf;
      await page.close();
      console.log(`[covers] rendered ${t.file} (${t.w}x${t.h})`);
    }

    // Update public/cover.svg to match the exact new 16-bit key art (zero ugly flat vectors, zero margins!)
    if (landscapeBuf) {
      const b64 = landscapeBuf.toString('base64');
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080" preserveAspectRatio="xMidYMid slice">\n` +
        `  <rect width="1920" height="1080" fill="#0d0622" />\n` +
        `  <image href="data:image/png;base64,${b64}" width="1920" height="1080" />\n` +
        `</svg>\n`;
      const coverSvgPath = join(PUBLIC_DIR, 'cover.svg');
      writeFileSync(coverSvgPath, svg, 'utf8');
      console.log(`[covers] updated ${coverSvgPath}`);
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
