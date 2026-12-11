import Phaser from 'phaser';
import type { ChapterDef } from './chapters.ts';

export interface ArtFile {
  key: string;
  file: string;
}

/**
 * Optional authored PNG overrides in `public/assets/art/<file>`.
 * Keep this list strictly in sync with files actually shipped in `public/assets/art/`
 * so CrazyGames QA never sees 404 Missing Resource warnings; any omitted key uses
 * the 16-bit procedural pixel art generators below.
 */
export const ART_FILES: readonly ArtFile[] = [];

export const artUrl = (f: ArtFile): string => `assets/art/${f.file}`;

export function preloadArt(scene: Phaser.Scene): void {
  for (const f of ART_FILES) scene.load.image(f.key, artUrl(f));
  scene.load.on('loaderror', () => {
    /* Missing optional PNG leaves the key unset so procedural 16-bit generators fill it. */
  });
}

function drawGrid(scene: Phaser.Scene, key: string, grid: readonly string[], palette: Record<string, string>, scale = 3): void {
  if (scene.textures.exists(key)) return;
  const rows = grid.length;
  const cols = grid[0]!.length;
  const tex = scene.textures.createCanvas(key, cols * scale, rows * scale);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < rows; y++) {
    const row = grid[y]!;
    for (let x = 0; x < cols; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  tex.refresh();
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// ============================================================================
// High-Detail 16-bit Pixel Sprites (POI, Fireball, Retreat Portal, Landmarks, UI Icons)
// Colored dark outlines (#160c24 / #1b1126) harmonize cleanly with organic biome terrain.
// ============================================================================

const POI_TIME_GRID = [
  '....KKKKKKKK....',
  '...KYYYYYYYYK...',
  '...KYYWWWWYYK...',
  '....KCCWWCCK....',
  '....KCCCCCCK....',
  '.....KCCCCK.....',
  '......KWWK......',
  '......KCCK......',
  '.....KCCCCK.....',
  '....KCCWWCCK....',
  '....KCCCCCCK....',
  '...KYYYYYYYYK...',
  '...KyyYYYYyyK...',
  '....KKKKKKKK....',
];
const POI_TIME_PALETTE: Record<string, string> = { K: '#160c24', Y: '#facc15', y: '#b45309', C: '#38bdf8', W: '#e0f2fe' };

const POI_SHRINE_GRID = [
  '.......KK.......',
  '......KWWK......',
  '.....KYYYYK.....',
  '....KYYWWYYK....',
  '....KOOYYOOK....',
  '.....KROORK.....',
  '....KRRRRRRK....',
  '...KSSSSSSSSK...',
  '...KSSsYYsSSK...',
  '....KSSSSSSK....',
  '...KssSSSSssK...',
  '..KSSSSSSSSSSK..',
  '..KssssssssssK..',
  '..KKKKKKKKKKKK..',
];
const POI_SHRINE_PALETTE: Record<string, string> = { K: '#160c24', W: '#fef9c3', Y: '#facc15', O: '#f97316', R: '#ef4444', S: '#94a3b8', s: '#475569' };

const POI_PORTAL_GRID = [
  '.....KKKKKK.....',
  '...KKPPPPPPKK...',
  '..KPPCCCCCCPPK..',
  '.KPCCWWPPWWCCPK.',
  '.KPCWPCCCCPWCPK.',
  'KPCWPCCWWCCPWCPK',
  'KPCWPCWWWWCPWCPK',
  'KPCWPCWWWWCPWCPK',
  'KPCWPCCWWCCPWCPK',
  '.KPCWPCCCCPWCPK.',
  '.KPCCWWPPWWCCPK.',
  '..KPPCCCCCCPPK..',
  '...KKPPPPPPKK...',
  '.....KKKKKK.....',
];
const POI_PORTAL_PALETTE: Record<string, string> = { K: '#160c24', P: '#9333ea', C: '#38bdf8', W: '#f0abfc' };

const TORCH_GRID = [
  '....KK....',
  '...KYYK...',
  '..KYWWYK..',
  '..KOYYOK..',
  '..KROORK..',
  '..KGGGGK..',
  '...KGGK...',
  '...KDDK...',
  '...KDDK...',
  '...KddK...',
  '....KK....',
];
const TORCH_PALETTE: Record<string, string> = { K: '#160c24', W: '#fef9c3', Y: '#facc15', O: '#f97316', R: '#dc2626', G: '#64748b', D: '#78350f', d: '#451a03' };

const SLASH_GRID = [
  '..........KKKK..',
  '........KKWWWWK.',
  '.......KWWCCCCWK',
  '......KWWCC..CWK',
  '.....KWWC.....KK',
  '....KWWC........',
  '....KWC.........',
  '...KWWC.........',
  '...KWC..........',
  '...KWC..........',
  '....KWC.........',
  '....KWWC........',
  '.....KWWC.....KK',
  '......KWWCC..CWK',
  '.......KWWCCCCWK',
  '........KKWWWWK.',
];
const SLASH_PALETTE: Record<string, string> = { K: '#160c24', W: '#ffffff', C: '#fef08a' };

// Animated 2-frame 16-bit Boss Fireball sprites (replaces raw add.circle!)
const FIREBALL_0 = [
  '.....KKKKKK.....',
  '...KKRRRRRRKK...',
  '..KRRROOOORRRK..',
  '.KROOOYYYYOOORK.',
  'KROOYYWWWWYYOORK',
  'KROOYWWWWWWYOORK',
  'KROOYYWWWWYYOORK',
  '.KROOOYYYYOOORK.',
  '..KRRROOOORRRK..',
  '...KKRRRRRRKK...',
  '.....KKKKKK.....',
];
const FIREBALL_1 = [
  '....KKKKKKKK....',
  '..KKRROOOORRKK..',
  '.KRROOYYYYOORRK.',
  'KROOYYWWWWYYOORK',
  'KROYYWWWWWWYYORK',
  'KROOYYWWWWYYOORK',
  '.KROOOYYYYOOORK.',
  '..KRRROOOORRRK..',
  '...KKRRRRRRKK...',
  '.....KKKKKK.....',
  '................',
];
const FIREBALL_PALETTE: Record<string, string> = { K: '#1c0a18', R: '#ef4444', O: '#f97316', Y: '#facc15', W: '#fef9c3' };

// Gothic Stone-Arch Retreat Portal for Boss Throne Room (replaces plain black rectangle!)
const RETREAT_PORTAL_GRID = [
  '.....KKKKKKKK.....',
  '...KKSSSSSSSSKK...',
  '..KSSssSSSSssSSK..',
  '.KSSsKKCCCCKKsSSK.',
  '.KSSKCCWWWWCCKSSK.',
  'KSSsKCWWBBWWCKsSSK',
  'KSSsKCWBBBBWCKsSSK',
  'KSSsKCWBBBBWCKsSSK',
  'KSSsKCWBBBBWCKsSSK',
  'KSSsKCWWBBWWCKsSSK',
  'KSSsKCCWWWWCCKsSSK',
  'KSSsKCCCCCCCCKsSSK',
  'KSSsKCCBBBBCCKsSSK',
  'KSSsKCCCCCCCCKsSSK',
  'KSSsKKKKKKKKKKsSSK',
  'KSSssSSSSSSSSssSSK',
  'KKKKKKKKKKKKKKKKKK',
];
const RETREAT_PORTAL_PALETTE: Record<string, string> = {
  K: '#09050f', S: '#64748b', s: '#334155', C: '#38bdf8', W: '#bae6fd', B: '#0284c7',
};

// Crisp 16-bit UI & Talent Icons (replaces ALL raw system Emojis!)
const ICON_PLAY = [
  '..KK........',
  '..KWK.......',
  '..KWWK......',
  '..KWWWK.....',
  '..KWWWWK....',
  '..KWWWWWK...',
  '..KWWWWK....',
  '..KWWWK.....',
  '..KWWK......',
  '..KWK.......',
  '..KK........',
];
const ICON_PAUSE = [
  '.KKKK..KKKK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KWWK..KWWK.',
  '.KKKK..KKKK.',
];
const ICON_SOUND_ON = [
  '.....KK..K..',
  '....KWWK..K.',
  '.KKKKWWK.K.K',
  '.KWWWWWKK..K',
  '.KWWWWWWK.KK',
  '.KWWWWWWK.KK',
  '.KWWWWWKK..K',
  '.KKKKWWK.K.K',
  '....KWWK..K.',
  '.....KK..K..',
];
const ICON_SOUND_OFF = [
  '.....KK.....',
  '....KWWK....',
  '.KKKKWWKR..R',
  '.KWWWWWK.RR.',
  '.KWWWWWK.RR.',
  '.KWWWWWK.RR.',
  '.KWWWWWK.RR.',
  '.KKKKWWKR..R',
  '....KWWK....',
  '.....KK.....',
];
const ICON_SWORD = [
  '.........KKK',
  '........KWWK',
  '.......KWCGK',
  '......KWCGK.',
  '.....KWCGK..',
  '..KKKWCGK...',
  '..KYYWGK....',
  '...KYYK.....',
  '..KDYDK.....',
  '.KDDK.......',
  '.KKK........',
];
const ICON_SHIELD = [
  '..KKKKKKKK..',
  '.KBBBBBBBBK.',
  '.KBLLBBLLBK.',
  '.KBBYYYYBBK.',
  '.KBBYYYYBBK.',
  '.KBBBBBBBBK.',
  '..KBBBBBBK..',
  '..KbbBBbbK..',
  '...KbbbbK...',
  '....KbbK....',
  '.....KK.....',
];
const ICON_BOOT = [
  '....KKKK....',
  '...KWWWWK...',
  '..KCCKKDDK..',
  '...KKKDDDK..',
  '....KDDDDK..',
  '....KDDDDK..',
  '...KDDDDDDK.',
  '..KDDDDDDDDK',
  '..KddddddddK',
  '..KKKKKKKKKK',
];
const ICON_TOME = [
  '..KKKKKKKK..',
  '.KPPPPPPPPK.',
  '.KPYYYYYYPK.',
  '.KPPPPPPPPK.',
  '.KPPWWWWPPK.',
  '.KPPPPPPPPK.',
  '.KppPPPPppK.',
  '.KWWWWWWWWK.',
  '.KKKKKKKKKK.',
];
const ICON_CROWN = [
  '.K...KK...K.',
  'KYK.KYYK.KYK',
  'KYYKKYYKKYYK',
  'KYYYYYYYYYYK',
  'KYRYYCCYYRYK',
  'KYYYYYYYYYYK',
  'KyyyyyyyyyyK',
  '.KKKKKKKKKK.',
];
const ICON_CRIT = [
  '.....KK.....',
  '....KRRK....',
  '...KRYYRK...',
  '.KKRYYYYRKK.',
  'KRRYYWWYYRRK',
  '.KKRYYYYRKK.',
  '...KRYYRK...',
  '....KRRK....',
  '.....KK.....',
];
const ICON_EVA = [
  '....KKKK....',
  '..KKCCCCKK..',
  '.KCCWWWWCCK.',
  'KCCWWKKWWCCK',
  '.KCCWWWWCCK.',
  '..KKCCCCKK..',
  '....KKKK....',
];
const ICON_HEART = [
  '.KKKK..KKKK.',
  'KRRRRKKRRRRK',
  'KRWWRRRRRRRK',
  'KRWRRRRRRRRK',
  'KRRRRRRRRRRK',
  '.KRRRRRRRRK.',
  '..KRRRRRRK..',
  '...KRRRRK...',
  '....KRRK....',
  '.....KK.....',
];
const ICON_ELIXIR = [
  '....KKKK....',
  '....KDDK....',
  '....KWWK....',
  '...KWWWWK...',
  '..KWPPPPWK..',
  '.KWPPWWPPWK.',
  '.KWPPPPPPWK.',
  '.KWppPPppWK.',
  '..KKKKKKKK..',
];
const ICON_FLAME = [
  '.....KK.....',
  '....KRRK....',
  '...KROORK...',
  '..KROYYORK..',
  '.KROYYYYORK.',
  '.KROYYWYORK.',
  '.KROYYYYORK.',
  '..KROOOORK..',
  '...KKKKKK...',
];
const ICON_SKULL = [
  '..KKKKKKKK..',
  '.KWWWWWWWWK.',
  'KWWWWWWWWWWK',
  'KWWKKWWKKWWK',
  'KWWKKWWKKWWK',
  'KWWWWKKWWWWK',
  '.KWWWWWWWWK.',
  '..KWKWWKWK..',
  '..KKKKKKKK..',
];
const UI_PALETTE: Record<string, string> = {
  K: '#120a1f', W: '#fef9c3', C: '#38bdf8', G: '#94a3b8', Y: '#facc15', y: '#b45309',
  D: '#92400e', d: '#451a03', B: '#3b82f6', b: '#1d4ed8', L: '#93c5fd',
  P: '#a855f7', p: '#6b21a8', R: '#f43f5e', O: '#f97316',
};

function rgbParts(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function shadeCss(hex: number, delta: number): string {
  const [r, g, b] = rgbParts(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v + delta)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

/** Deterministic PRNG for organic, non-repeating 16-bit ground tile textures. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a large 256x256 organic multi-tile 16-bit pixel ground texture per biome zone.
 * Eliminates the repetitive 64x64 dot-grid completely while delivering lush SNES/GBA RPG terrain!
 */
export function ensureBiomeTile(scene: Phaser.Scene, chapterId: ChapterDef['id'], zoneIdx: number, baseHex: number): string {
  const key = `px-tile256-${chapterId}-${zoneIdx}`;
  if (scene.textures.exists(key)) return key;

  const size = 256;
  const px = 4; // 64x64 logical pixel grid scaled 4x
  const tex = scene.textures.createCanvas(key, size, size);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = shadeCss(baseHex, 0);
  ctx.fillRect(0, 0, size, size);

  const seed = chapterId.split('').reduce((acc, c) => acc * 37 + c.charCodeAt(0), 101 + zoneIdx * 211);
  const rand = mulberry32(seed);

  // Soft organic moss/soil/snow patches (3x3..5x4 pixel clusters)
  for (let i = 0; i < 42; i++) {
    const gx = Math.floor(rand() * 60);
    const gy = Math.floor(rand() * 60);
    const pw = 2 + Math.floor(rand() * 4);
    const ph = 2 + Math.floor(rand() * 3);
    const delta = rand() < 0.52 ? -10 : 9;
    ctx.fillStyle = shadeCss(baseHex, delta);
    ctx.fillRect(gx * px, gy * px, pw * px, ph * px);
  }

  // Subtle pixel grain dither
  for (let i = 0; i < 210; i++) {
    const gx = Math.floor(rand() * 64);
    const gy = Math.floor(rand() * 64);
    ctx.fillStyle = shadeCss(baseHex, rand() < 0.5 ? -14 : 12);
    ctx.fillRect(gx * px, gy * px, px, px);
  }

  // Organic biome details scattered naturally across 256x256 (zero uniform dot-grid!)
  if (chapterId === 'chrono-quest') {
    const bladeLight = shadeCss(baseHex, 24);
    const bladeDark = shadeCss(baseHex, -22);
    for (let i = 0; i < 24; i++) {
      const gx = 2 + Math.floor(rand() * 58);
      const gy = 2 + Math.floor(rand() * 58);
      ctx.fillStyle = bladeDark;
      ctx.fillRect(gx * px, (gy + 1) * px, px * 2, px);
      ctx.fillStyle = bladeLight;
      ctx.fillRect(gx * px, gy * px, px, px);
      ctx.fillRect((gx + 2) * px, (gy - 1) * px, px, px);
    }
    // Just 4-5 sparse, natural wildflowers per 256x256 patch
    if (zoneIdx < 2) {
      const petals = zoneIdx === 0 ? ['#fef08a', '#f8fafc', '#fda4af'] : ['#bae6fd', '#e9d5ff'];
      for (let i = 0; i < 5; i++) {
        const gx = 4 + Math.floor(rand() * 56);
        const gy = 4 + Math.floor(rand() * 56);
        ctx.fillStyle = bladeDark;
        ctx.fillRect(gx * px, (gy + 1) * px, px, px);
        ctx.fillStyle = petals[i % petals.length]!;
        ctx.fillRect(gx * px, gy * px, px, px);
      }
    } else {
      // Sparse dark pebbles in high zones
      for (let i = 0; i < 8; i++) {
        const gx = 3 + Math.floor(rand() * 58);
        const gy = 3 + Math.floor(rand() * 58);
        ctx.fillStyle = shadeCss(baseHex, -26);
        ctx.fillRect(gx * px, gy * px, px * 2, px);
        ctx.fillStyle = shadeCss(baseHex, 14);
        ctx.fillRect(gx * px, gy * px, px, px);
      }
    }
  } else if (chapterId === 'frost-chronicle') {
    for (let i = 0; i < 22; i++) {
      const gx = 2 + Math.floor(rand() * 58);
      const gy = 2 + Math.floor(rand() * 58);
      ctx.fillStyle = i < 6 ? '#e0f2fe' : shadeCss(baseHex, 20);
      ctx.fillRect(gx * px, gy * px, px * 2, px);
    }
  } else if (chapterId === 'inferno-saga') {
    for (let i = 0; i < 14; i++) {
      const gx = 3 + Math.floor(rand() * 56);
      const gy = 3 + Math.floor(rand() * 56);
      ctx.fillStyle = i < 4 ? '#f97316' : shadeCss(baseHex, -24);
      ctx.fillRect(gx * px, gy * px, px * 2, px);
      ctx.fillRect((gx + 1) * px, (gy + 1) * px, px * 2, px);
    }
  } else if (chapterId === 'cyber-neon') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.11)';
    ctx.fillRect(0, 0, size, px);
    ctx.fillRect(0, 0, px, size);
    ctx.fillRect(128, 0, px, size);
    ctx.fillRect(0, 128, size, px);
    for (let i = 0; i < 10; i++) {
      const gx = Math.floor(rand() * 60);
      const gy = Math.floor(rand() * 60);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 121, 249, 0.25)' : 'rgba(34, 211, 238, 0.24)';
      ctx.fillRect(gx * px, gy * px, px * 3, px);
    }
  } else {
    for (let i = 0; i < 18; i++) {
      const gx = 2 + Math.floor(rand() * 58);
      const gy = 2 + Math.floor(rand() * 58);
      ctx.fillStyle = i < 5 ? '#fde047' : 'rgba(192, 132, 252, 0.42)';
      ctx.fillRect(gx * px, gy * px, px, px);
    }
  }

  tex.refresh();
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

/** Generates a crisp beveled 16-bit RPG Title Logo (`cr-logo`) when no external PNG is shipped. */
export function ensureTitleLogo(scene: Phaser.Scene): void {
  const key = 'cr-logo';
  if (scene.textures.exists(key)) return;

  const w = 720;
  const h = 210;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();

  const glow = ctx.createRadialGradient(w / 2, 92, 18, w / 2, 92, 300);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.28)');
  glow.addColorStop(0.55, 'rgba(217, 119, 6, 0.10)');
  glow.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Diagonal heroic sword blade behind wordmark
  ctx.save();
  ctx.translate(w / 2 + 24, 92);
  ctx.rotate(-0.11);
  ctx.fillStyle = '#09050f';
  ctx.fillRect(-260, -10, 520, 20);
  const blade = ctx.createLinearGradient(-250, 0, 250, 0);
  blade.addColorStop(0, '#94a3b8');
  blade.addColorStop(0.5, '#f8fafc');
  blade.addColorStop(1, '#38bdf8');
  ctx.fillStyle = blade;
  ctx.fillRect(-252, -5, 504, 10);
  ctx.restore();

  // Glowing Chrono-Clock crest on the left (clean spacing before "C")
  const cx = 62;
  const cy = 92;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#09050f';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#38bdf8';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 31, 0, Math.PI * 2);
  ctx.fillStyle = '#13092b';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21);
    ctx.lineTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - 18);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 14, cy + 8);
  ctx.stroke();
  ctx.restore();

  // Main beveled metallic wordmark: "CHRONO RUSH"
  const textX = 408;
  const textY = 102;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Trebuchet MS", "Arial Black", system-ui, sans-serif';

  ctx.lineJoin = 'round';
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#09050f';
  ctx.strokeText('CHRONO RUSH', textX, textY + 6);

  ctx.lineWidth = 12;
  ctx.strokeStyle = '#2e1065';
  ctx.strokeText('CHRONO RUSH', textX, textY);

  const textGrad = ctx.createLinearGradient(0, 56, 0, 134);
  textGrad.addColorStop(0, '#fef9c3');
  textGrad.addColorStop(0.42, '#facc15');
  textGrad.addColorStop(0.78, '#f59e0b');
  textGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = textGrad;
  ctx.fillText('CHRONO RUSH', textX, textY);

  // Subtitle pill ribbon
  const pillW = 410;
  const pillH = 32;
  const px = textX - pillW / 2;
  const py = 152;
  ctx.fillStyle = 'rgba(19, 9, 43, 0.94)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, pillH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 16px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('BEAT THE CLOCK  •  SLAY THE DEMON LORD', textX, py + pillH / 2 + 1);

  tex.refresh();
}

export function ensureExtraArt(scene: Phaser.Scene): void {
  drawGrid(scene, 'px-poi-time', POI_TIME_GRID, POI_TIME_PALETTE, 3);
  drawGrid(scene, 'px-poi-shrine', POI_SHRINE_GRID, POI_SHRINE_PALETTE, 3);
  drawGrid(scene, 'px-poi-portal', POI_PORTAL_GRID, POI_PORTAL_PALETTE, 3);
  drawGrid(scene, 'px-torch', TORCH_GRID, TORCH_PALETTE, 3);
  drawGrid(scene, 'px-slash-arc', SLASH_GRID, SLASH_PALETTE, 4);
  drawGrid(scene, 'px-fireball-0', FIREBALL_0, FIREBALL_PALETTE, 3);
  drawGrid(scene, 'px-fireball-1', FIREBALL_1, FIREBALL_PALETTE, 3);
  drawGrid(scene, 'px-retreat-portal', RETREAT_PORTAL_GRID, RETREAT_PORTAL_PALETTE, 6);

  // UI & Talent pixel icons (replaces ALL raw system Emojis!)
  drawGrid(scene, 'px-icon-play', ICON_PLAY, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-pause', ICON_PAUSE, UI_PALETTE, 2);
  drawGrid(scene, 'px-icon-sound-on', ICON_SOUND_ON, UI_PALETTE, 2);
  drawGrid(scene, 'px-icon-sound-off', ICON_SOUND_OFF, UI_PALETTE, 2);
  drawGrid(scene, 'px-icon-sword', ICON_SWORD, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-shield', ICON_SHIELD, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-boot', ICON_BOOT, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-tome', ICON_TOME, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-crown', ICON_CROWN, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-crit', ICON_CRIT, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-eva', ICON_EVA, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-heart', ICON_HEART, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-elixir', ICON_ELIXIR, UI_PALETTE, 3);
  drawGrid(scene, 'px-icon-flame', ICON_FLAME, UI_PALETTE, 2);
  drawGrid(scene, 'px-icon-skull', ICON_SKULL, UI_PALETTE, 2);
  ensureTitleLogo(scene);
}
