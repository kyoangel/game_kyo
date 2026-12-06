import Phaser from 'phaser';
import type { ChapterDef } from './chapters.ts';

export interface ArtFile {
  key: string;
  file: string;
}

/**
 * Optional authored PNG overrides in `public/assets/art/<file>`.
 * Any shipped PNG wins automatically; missing files cleanly fall back to the
 * high-craft 16-bit procedural pixel art generators below.
 */
export const ART_FILES: readonly ArtFile[] = [
  { key: 'cr-logo', file: 'logo.png' },
  { key: 'px-village', file: 'village.png' },
  { key: 'px-castle', file: 'castle.png' },
  { key: 'px-poi-time', file: 'poi-time.png' },
  { key: 'px-poi-shrine', file: 'poi-shrine.png' },
  { key: 'px-poi-portal', file: 'poi-portal.png' },
];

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

const POI_TIME_PALETTE: Record<string, string> = {
  K: '#09050f',
  Y: '#facc15',
  y: '#b45309',
  C: '#38bdf8',
  W: '#e0f2fe',
};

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

const POI_SHRINE_PALETTE: Record<string, string> = {
  K: '#09050f',
  W: '#fef9c3',
  Y: '#facc15',
  O: '#f97316',
  R: '#ef4444',
  S: '#94a3b8',
  s: '#475569',
};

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

const POI_PORTAL_PALETTE: Record<string, string> = {
  K: '#09050f',
  P: '#9333ea',
  C: '#38bdf8',
  W: '#f0abfc',
};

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

const TORCH_PALETTE: Record<string, string> = {
  K: '#09050f',
  W: '#fef9c3',
  Y: '#facc15',
  O: '#f97316',
  R: '#dc2626',
  G: '#64748b',
  D: '#78350f',
  d: '#451a03',
};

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

const SLASH_PALETTE: Record<string, string> = {
  K: '#09050f',
  W: '#ffffff',
  C: '#fef08a',
};

function rgbParts(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function shadeCss(hex: number, delta: number): string {
  const [r, g, b] = rgbParts(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v + delta)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

/** Deterministic PRNG for crisp, flicker-free 16-bit ground tile textures. */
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
 * Generates a rich 64x64 seamless 16-bit pixel ground tile tailored to the chapter biome & zone.
 * Replaces flat solid-color rectangles with authentic SNES/GBA RPG terrain detail.
 */
export function ensureBiomeTile(scene: Phaser.Scene, chapterId: ChapterDef['id'], zoneIdx: number, baseHex: number): string {
  const key = `px-tile-${chapterId}-${zoneIdx}`;
  if (scene.textures.exists(key)) return key;

  const size = 64;
  const px = 4; // 16x16 logical pixel grid scaled 4x
  const tex = scene.textures.createCanvas(key, size, size);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = shadeCss(baseHex, 0);
  ctx.fillRect(0, 0, size, size);

  const seed = chapterId.split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 17 + zoneIdx * 97);
  const rand = mulberry32(seed);

  // Subtle pixel dither patches so large fields have tactile RPG depth
  for (let gy = 0; gy < 16; gy++) {
    for (let gx = 0; gx < 16; gx++) {
      const r = rand();
      if (r < 0.16) {
        ctx.fillStyle = shadeCss(baseHex, -12);
        ctx.fillRect(gx * px, gy * px, px, px);
      } else if (r < 0.28) {
        ctx.fillStyle = shadeCss(baseHex, 10);
        ctx.fillRect(gx * px, gy * px, px, px);
      }
    }
  }

  // Biome-specific micro-details (grass blades, snow sparkles, magma cracks, neon traces, starlight)
  if (chapterId === 'chrono-quest') {
    const tuftColor = zoneIdx < 2 ? shadeCss(baseHex, 26) : shadeCss(baseHex, -20);
    const flowerColor = zoneIdx === 0 ? '#fef08a' : zoneIdx === 1 ? '#bae6fd' : '#c084fc';
    for (let i = 0; i < 6; i++) {
      const gx = Math.floor(rand() * 14) + 1;
      const gy = Math.floor(rand() * 14) + 1;
      ctx.fillStyle = tuftColor;
      ctx.fillRect(gx * px, gy * px, px, px);
      ctx.fillRect((gx + 1) * px, (gy - 1) * px, px, px);
      if (i === 0 && zoneIdx < 2) {
        ctx.fillStyle = flowerColor;
        ctx.fillRect(gx * px, (gy - 1) * px, px, px);
      }
    }
  } else if (chapterId === 'frost-chronicle') {
    for (let i = 0; i < 6; i++) {
      const gx = Math.floor(rand() * 14) + 1;
      const gy = Math.floor(rand() * 14) + 1;
      ctx.fillStyle = i < 2 ? '#e0f2fe' : shadeCss(baseHex, 24);
      ctx.fillRect(gx * px, gy * px, px * 2, px);
    }
  } else if (chapterId === 'inferno-saga') {
    for (let i = 0; i < 5; i++) {
      const gx = Math.floor(rand() * 13) + 1;
      const gy = Math.floor(rand() * 13) + 1;
      ctx.fillStyle = i === 0 ? '#f97316' : shadeCss(baseHex, -22);
      ctx.fillRect(gx * px, gy * px, px * 2, px);
      ctx.fillRect((gx + 1) * px, (gy + 1) * px, px, px);
    }
  } else if (chapterId === 'cyber-neon') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.fillRect(0, 0, size, px);
    ctx.fillRect(0, 0, px, size);
    ctx.fillStyle = 'rgba(232, 121, 249, 0.22)';
    ctx.fillRect(8 * px, 8 * px, px * 2, px);
  } else {
    // Celestial Fall: stardust motes & golden temple inlay
    for (let i = 0; i < 5; i++) {
      const gx = Math.floor(rand() * 14) + 1;
      const gy = Math.floor(rand() * 14) + 1;
      ctx.fillStyle = i === 0 ? '#fde047' : 'rgba(192, 132, 252, 0.45)';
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

  const w = 680;
  const h = 210;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();

  // Subtle heroic crest glow behind emblem
  const glow = ctx.createRadialGradient(w / 2, 92, 18, w / 2, 92, 280);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.26)');
  glow.addColorStop(0.55, 'rgba(217, 119, 6, 0.10)');
  glow.addColorStop(1, 'rgba(19, 9, 43, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Crossed golden sword blade behind the title
  ctx.save();
  ctx.translate(w / 2, 92);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#09050f';
  ctx.fillRect(-260, -10, 520, 20);
  const blade = ctx.createLinearGradient(-250, 0, 250, 0);
  blade.addColorStop(0, '#94a3b8');
  blade.addColorStop(0.5, '#f8fafc');
  blade.addColorStop(1, '#38bdf8');
  ctx.fillStyle = blade;
  ctx.fillRect(-252, -5, 504, 10);
  ctx.restore();

  // Glowing Chrono-Clock crest on the left of the wordmark
  const cx = 76;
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

  // Clock ticks & hands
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
  const textX = 372;
  const textY = 104;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Trebuchet MS", "Arial Black", system-ui, sans-serif';

  // Deep drop shadow
  ctx.lineJoin = 'round';
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#09050f';
  ctx.strokeText('CHRONO RUSH', textX, textY + 6);

  // Dark bronze outline
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#2e1065';
  ctx.strokeText('CHRONO RUSH', textX, textY);

  // Bright gold-to-amber vertical metallic gradient fill
  const textGrad = ctx.createLinearGradient(0, 56, 0, 134);
  textGrad.addColorStop(0, '#fef9c3');
  textGrad.addColorStop(0.42, '#facc15');
  textGrad.addColorStop(0.78, '#f59e0b');
  textGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = textGrad;
  ctx.fillText('CHRONO RUSH', textX, textY);

  // Subtitle pill ribbon
  const pillW = 390;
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
  ensureTitleLogo(scene);
}
