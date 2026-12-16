import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithEsbuild } from 'vite';

const game = fileURLToPath(new URL('../', import.meta.url));
const previews = fileURLToPath(new URL('../../../dist/blade/', import.meta.url));
const background = '#68b865';
const coverLimit = 250_000;

const layouts = [
  {
    width: 1280, height: 720, horizon: 0.35, file: 'public/cover.svg',
    hero: [371, 384, 300], goblin: [906, 419, 216], slime: [795, 584, 126], boss: [1062, 233, 294],
    title: [409, 616, 1.19],
    previews: [['cover-1280.png', 1280, 720], ['cover-246.png', 246, 138], ['cover-320.png', 320, 180]],
  },
  {
    width: 800, height: 1200, horizon: 0.41, file: 'store/src/portrait.svg',
    hero: [247, 632, 323], goblin: [600, 673, 197], slime: [583, 881, 130], boss: [566, 344, 398],
    title: [400, 1060, 1.23],
    previews: [['portrait.png', 800, 1200]],
  },
  {
    width: 800, height: 800, horizon: 0.36, file: 'store/src/square.svg',
    hero: [249, 432, 257], goblin: [601, 457, 169], slime: [539, 607, 106], boss: [621, 236, 253],
    title: [400, 702, 1.09],
    previews: [['square.png', 800, 800]],
  },
];

async function prepareTextures(page) {
  const filename = join(game, 'src/art.ts');
  const source = await readFile(filename, 'utf8');
  const { code } = await transformWithEsbuild(source, filename, { format: 'cjs' });
  await page.setContent('<!doctype html><meta charset="utf-8"><title>Chrono Blade cover renderer</title>');
  await page.addScriptTag({ content: `(() => {
    const module = { exports: {} };
    function require(name) {
      if (name !== 'phaser') throw new Error('Unexpected art dependency: ' + name);
      return { Textures: { FilterMode: { LINEAR: 0 } } };
    }
    ${code}
    // Run the game's own texture factories without booting a scene or game loop.
    const canvases = new Map();
    module.exports.ensureChronoBladeArt({
      textures: {
        exists: key => canvases.has(key),
        createCanvas(key, width, height) {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvases.set(key, canvas);
          return { getContext: () => canvas.getContext('2d'), refresh() {} };
        },
        get: () => ({ setFilter() {} }),
      },
    });
    window.coverTextures = canvases;
  })();` });
}

// Runs inside Chromium. All character, equipment and landscape sprites come
// from the canvases produced by art.ts. The composition adds light, shadows and FX.
async function renderArtwork({ layout, background, coverLimit }) {
  const { width, height, horizon, hero, goblin, slime, boss, title } = layout;
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const ctx = output.getContext('2d');
  ctx.imageSmoothingQuality = 'high';

  const art = (key) => {
    const canvas = window.coverTextures.get(key);
    if (!canvas) throw new Error(`Missing Chrono Blade texture: ${key}`);
    return canvas;
  };

  function linear(x1, y1, x2, y2, stops) {
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    return gradient;
  }

  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function sprite(key, x, y, size, { turn = 0, originY = 0.5, opacity = 1, flip = false } = {}) {
    const image = art(key);
    const w = size * image.width / image.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    if (flip) ctx.scale(-1, 1);
    ctx.globalAlpha = opacity;
    ctx.drawImage(image, -w / 2, -size * originY, w, size);
    ctx.restore();
  }

  function shadow([x, y, size], opacity = 0.27) {
    ellipse(x - size * 0.035, y + size * 0.43, size * 0.27, size * 0.061, `rgba(21, 71, 42, ${opacity})`);
  }

  // High, bright horizon with soft bands of color behind the silhouettes.
  const edge = height * horizon;
  ctx.fillStyle = linear(0, 0, 0, edge * 1.4, [[0, '#72cfdf'], [0.64, '#bdeed8'], [1, '#fff2bb']]);
  ctx.fillRect(0, 0, width, height);
  const sunX = width * 0.78;
  const sunY = edge * 0.34;
  const sunRadius = Math.min(width, height) * 0.28;
  const daylight = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunRadius);
  daylight.addColorStop(0, 'rgba(255, 247, 196, .94)');
  daylight.addColorStop(0.38, 'rgba(255, 247, 196, .44)');
  daylight.addColorStop(1, 'rgba(255, 247, 196, 0)');
  ellipse(sunX, sunY, sunRadius, sunRadius, daylight);

  const fieldEdge = (y) => {
    ctx.beginPath();
    ctx.moveTo(0, y + 18);
    ctx.bezierCurveTo(width * 0.21, y - 59, width * 0.35, y + 52, width * 0.61, y + 14);
    ctx.bezierCurveTo(width * 0.77, y - 8, width * 0.92, y - 66, width, y - 16);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
  };

  fieldEdge(edge - 63);
  ctx.fillStyle = '#9bd9a0';
  ctx.fill();
  fieldEdge(edge - 31);
  ctx.fillStyle = '#7bc98b';
  ctx.fill();
  fieldEdge(edge);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = linear(0, edge, 0, height, [[0, '#9cda6c'], [0.38, background], [1, '#44995c']]);
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = ctx.createPattern(art('cb-ground-meadow'), 'repeat');
  ctx.fillRect(0, edge - 70, width, height - edge + 70);
  ctx.restore();

  const treeInset = width * 0.02;
  const leftTree = Math.min(width, height) * 0.19;
  const rightTree = Math.min(width, height) * 0.16;
  sprite('cb-tree-meadow', treeInset + leftTree / 2, edge - 28, leftTree, { opacity: 0.52 });
  sprite('cb-tree-meadow', width - treeInset - rightTree / 2, edge - 23, rightTree, { opacity: 0.45 });

  shadow(boss, 0.16);
  sprite('cb-boss-meadow', ...boss);
  shadow(slime);
  shadow(goblin);
  shadow(hero, 0.32);

  const [hx, hy, heroSize] = hero;
  const scale = heroSize / 300;

  // The dash trail and heavy swing use the gold and cyan of the game's cleave.
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.strokeStyle = linear(-180, 0, 24, 6, [[0, 'rgba(66,245,255,0)'], [1, 'rgba(228,255,238,.78)']]);
  for (const [x, y, tip, weight] of [[-188, 65, 23, 8], [-175, 95, -3, 4], [-165, 41, -18, 5]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(-86, y - 9, tip, y - 37);
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  ctx.restore();

  sprite('cb-hero-cape', hx - 76 * scale, hy + 48 * scale, 225 * scale, { turn: 1.14, flip: true });
  sprite('cb-hero-body', hx, hy, heroSize, { turn: 0.19 });

  const [gx, gy, goblinSize] = goblin;
  const cutWidth = (gx - hx) / 420;
  ctx.save();
  ctx.translate(hx + (gx - hx) * 0.54, hy + (gy - hy) * 0.55);
  ctx.scale(cutWidth, scale);
  ctx.beginPath();
  ctx.moveTo(-131, -152);
  ctx.bezierCurveTo(6, -223, 171, -174, 185, -44);
  ctx.bezierCurveTo(202, 74, 124, 170, -3, 189);
  ctx.bezierCurveTo(99, 131, 151, 52, 131, -30);
  ctx.bezierCurveTo(113, -102, 21, -167, -131, -152);
  ctx.closePath();
  ctx.shadowColor = '#ffe167';
  ctx.shadowBlur = 39;
  ctx.fillStyle = linear(-20, -177, 127, 156, [[0, '#fff2a6'], [0.33, '#ffc741'], [0.59, '#fff9d5'], [0.84, '#84f9fa'], [1, '#45e4e5']]);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(-90, -158);
  ctx.bezierCurveTo(22, -186, 155, -151, 166, -38);
  ctx.bezierCurveTo(179, 45, 126, 133, 41, 167);
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#fffef0';
  ctx.stroke();
  ctx.restore();

  sprite('cb-weapon-sunblade', hx + 83 * scale, hy + 22 * scale, 293 * scale, { turn: 0.96, originY: 0.85 });
  sprite('cb-enemy-slime', ...slime, { turn: 0.23 });
  sprite('cb-enemy-goblin', gx, gy, goblinSize, { turn: 0.28 });

  // Large, sparse impact accents show where the swing catches the enemies.
  ctx.fillStyle = '#fff7b1';
  for (const [x, y, dx, dy] of [
    [gx - goblinSize * 0.36, gy - goblinSize * 0.32, 23, -30],
    [gx + goblinSize * 0.47, gy - goblinSize * 0.12, 29, -18],
    [slime[0] - slime[2] * 0.37, slime[1] - slime[2] * 0.24, -22, -18],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * scale, y + dy * scale);
    ctx.lineTo(x + (dx * 0.64 - dy * 0.24) * scale, y + (dy * 0.64 + dx * 0.24) * scale);
    ctx.closePath();
    ctx.fill();
  }

  // Lettering from art.ts's cb-logo block, laid out without its decorative layers.
  const [titleX, titleY, titleScale] = title;
  const heading = 'CHRONO BLADE';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Trebuchet MS", "Arial Black", system-ui, sans-serif';
  ctx.lineJoin = 'round';
  const margin = width * 0.05;
  const available = 2 * Math.min(titleX - margin, width - margin - titleX);
  const fit = Math.min(titleScale, available / (ctx.measureText(heading).width + 18));
  ctx.translate(titleX, titleY);
  ctx.scale(fit, fit);
  ctx.translate(-420, -96);

  ctx.lineWidth = 18;
  ctx.strokeStyle = '#18102b';
  ctx.strokeText(heading, 420, 104);
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#4a210a';
  ctx.strokeText(heading, 420, 99);
  ctx.fillStyle = linear(0, 58, 0, 134, [
    [0, '#fff6b8'], [0.45, '#ffd042'], [0.82, '#e59c24'], [1, '#c96b10'],
  ]);
  ctx.fillText(heading, 420, 96);
  ctx.restore();

  let raster;
  for (const quality of [0.93, 0.88, 0.82, 0.76, 0.68, 0.58]) {
    const data = output.toDataURL('image/webp', quality);
    if (!data.startsWith('data:image/webp;base64,')) throw new Error('Chromium did not encode WebP');
    if (data.length + 512 <= coverLimit) {
      raster = data;
      break;
    }
  }
  if (!raster) throw new Error(`Artwork exceeds ${coverLimit} bytes at ${width}×${height}`);

  const compressed = new Image();
  compressed.src = raster;
  await compressed.decode();
  const renderedPreviews = layout.previews.map(([filename, w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(compressed, 0, 0, w, h);
    return { filename, data: canvas.toDataURL('image/png').split(',')[1] };
  });
  return { raster, renderedPreviews };
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await prepareTextures(page);
  const rendered = [];
  for (const layout of layouts) {
    const { width, height } = layout;
    const { raster, renderedPreviews } = await page.evaluate(renderArtwork, { layout, background, coverLimit });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`
      + `  <rect width="${width}" height="${height}" fill="${background}"/>\n`
      + `  <image width="${width}" height="${height}" href="${raster}"/>\n</svg>\n`;
    const size = Buffer.byteLength(svg);
    if (size > coverLimit) throw new Error(`${layout.file} exceeds ${coverLimit} bytes`);
    rendered.push({ layout, svg, size, renderedPreviews });
  }

  await mkdir(previews, { recursive: true });
  for (const { layout, svg, size, renderedPreviews } of rendered) {
    const path = join(game, layout.file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, svg);
    console.log(`${layout.file}: ${layout.width}×${layout.height}, ${size} bytes`);
    for (const { filename, data } of renderedPreviews) {
      await writeFile(join(previews, filename), Buffer.from(data, 'base64'));
    }
  }
} finally {
  await browser.close();
}
