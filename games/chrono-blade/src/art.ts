import Phaser from 'phaser';
import type { BiomeId, BlessingId } from './sim.ts';

const INK = '#18102b';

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

/** Creates a 2x supersampled crisp HD Canvas2D texture with smooth LINEAR filtering. */
function makeHdTex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) return;
  const scale = 2;
  const tex = scene.textures.createCanvas(key, w * scale, h * scale);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx, w, h);
  ctx.restore();
  tex.refresh();
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
}

function celCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  shade: string,
  highlight?: string,
  inkW = 2.6,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.clip();

  // Cel shadow crescent on bottom-right
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(cx + r * 0.28, cy + r * 0.28, r * 0.96, 0, Math.PI * 2);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fill();

  // Re-paint lit upper-left core
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx - r * 0.14, cy - r * 0.18, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  if (highlight) {
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (inkW > 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = inkW;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHeroBody(scene: Phaser.Scene): void {
  makeHdTex(scene, 'cb-hero-body', 68, 68, (ctx) => {
    const cx = 34;
    // Boots
    ctx.fillStyle = '#525c7a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(cx - 13, 50, 10, 12, 4);
    ctx.roundRect(cx + 3, 50, 10, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Royal blue armored tunic
    ctx.fillStyle = '#2b6de8';
    ctx.beginPath();
    ctx.roundRect(cx - 15, 32, 30, 22, 7);
    ctx.fill();
    // Shade right half
    ctx.fillStyle = '#1b449e';
    ctx.beginPath();
    ctx.roundRect(cx + 1, 33, 13, 20, 5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(cx - 15, 32, 30, 22, 7);
    ctx.stroke();

    // Golden belt & pauldrons
    ctx.fillStyle = '#ffd95a';
    ctx.fillRect(cx - 14, 45, 28, 5);
    ctx.strokeRect(cx - 14, 45, 28, 5);
    ctx.fillStyle = '#42f5ff';
    ctx.fillRect(cx - 4, 45, 8, 5);
    ctx.strokeRect(cx - 4, 45, 8, 5);

    celCircle(ctx, cx - 15, 37, 6.5, '#cbd5e1', '#7c8ba6', '#ffffff', 2.2);
    celCircle(ctx, cx + 15, 37, 6.5, '#cbd5e1', '#7c8ba6', '#ffffff', 2.2);

    // Chibi Knight Head
    celCircle(ctx, cx, 22, 15.5, '#ffd4b2', '#e8a882', '#fff4e6', 2.6);

    // Crimson headband
    ctx.fillStyle = '#e6354c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - 16, 12, 32, 6, 3);
    ctx.fill();
    ctx.stroke();

    // Swept golden hair crown
    ctx.fillStyle = '#ffcf48';
    ctx.beginPath();
    ctx.moveTo(cx - 17, 15);
    ctx.quadraticCurveTo(cx - 14, 2, cx - 2, 4);
    ctx.quadraticCurveTo(cx + 8, 1, cx + 15, 9);
    ctx.quadraticCurveTo(cx + 19, 13, cx + 16, 17);
    ctx.lineTo(cx + 8, 13);
    ctx.lineTo(cx + 2, 17);
    ctx.lineTo(cx - 6, 13);
    ctx.lineTo(cx - 12, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hair specular highlight
    ctx.fillStyle = '#fff4a8';
    ctx.beginPath();
    ctx.ellipse(cx - 4, 9, 6, 2.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Determined eyes with white catchlights
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(cx - 5.5, 24, 2.6, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 5.5, 24, 2.6, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 6.3, 22.7, 1.1, 0, Math.PI * 2);
    ctx.arc(cx + 4.7, 22.7, 1.1, 0, Math.PI * 2);
    ctx.fill();
  });

  // Flowing Crimson Cape (separate layer for sway!)
  makeHdTex(scene, 'cb-hero-cape', 48, 48, (ctx) => {
    ctx.fillStyle = '#d92644';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(14, 8);
    ctx.lineTo(34, 8);
    ctx.quadraticCurveTo(40, 26, 42, 42);
    ctx.lineTo(28, 37);
    ctx.lineTo(24, 43);
    ctx.lineTo(18, 37);
    ctx.lineTo(6, 42);
    ctx.quadraticCurveTo(8, 26, 14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8f132d';
    ctx.beginPath();
    ctx.moveTo(26, 10);
    ctx.lineTo(33, 10);
    ctx.lineTo(40, 40);
    ctx.lineTo(28, 35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

function drawWeapons(scene: Phaser.Scene): void {
  // 1. Sunblade (heroic broad Chrono sword)
  makeHdTex(scene, 'cb-weapon-sunblade', 44, 76, (ctx) => {
    const cx = 22;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    // Blade
    ctx.fillStyle = '#e6f4ff';
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(cx + 9, 18);
    ctx.lineTo(cx + 7, 52);
    ctx.lineTo(cx - 7, 52);
    ctx.lineTo(cx - 9, 18);
    ctx.closePath();
    ctx.fill();
    // Shade right bevel
    ctx.fillStyle = '#9eb8d9';
    ctx.beginPath();
    ctx.moveTo(cx, 5);
    ctx.lineTo(cx + 8, 18);
    ctx.lineTo(cx + 6, 51);
    ctx.lineTo(cx, 51);
    ctx.closePath();
    ctx.fill();
    // Glowing cyan chrono fuller
    ctx.fillStyle = '#42f5ff';
    ctx.fillRect(cx - 2, 16, 4, 32);
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(cx + 9, 18);
    ctx.lineTo(cx + 7, 52);
    ctx.lineTo(cx - 7, 52);
    ctx.lineTo(cx - 9, 18);
    ctx.closePath();
    ctx.stroke();

    // Winged gold crossguard
    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.roundRect(cx - 15, 50, 30, 8, 4);
    ctx.fill();
    ctx.stroke();
    // Hilt & cyan pommel
    ctx.fillStyle = '#7c3f1d';
    ctx.fillRect(cx - 3.5, 58, 7, 10);
    ctx.strokeRect(cx - 3.5, 58, 7, 10);
    celCircle(ctx, cx, 70, 4.5, '#42f5ff', '#1f8fff', '#ffffff', 2);
  });

  // 2. Storm Twin-Daggers (sleek cyan-lightning curve blade)
  makeHdTex(scene, 'cb-weapon-twin-daggers', 44, 68, (ctx) => {
    const cx = 22;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#42f5ff';
    ctx.beginPath();
    ctx.moveTo(cx + 2, 6);
    ctx.quadraticCurveTo(cx + 13, 24, cx + 6, 46);
    ctx.lineTo(cx - 5, 46);
    ctx.quadraticCurveTo(cx - 2, 24, cx + 2, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx + 2, 9);
    ctx.quadraticCurveTo(cx + 8, 22, cx + 2, 42);
    ctx.lineTo(cx - 1, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.roundRect(cx - 11, 45, 22, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 3, 51, 6, 11);
    ctx.strokeRect(cx - 3, 51, 6, 11);
  });

  // 3. Crimson Greatsword (massive heavy ruby-gold cleaver)
  makeHdTex(scene, 'cb-weapon-crimson-greatsword', 56, 92, (ctx) => {
    const cx = 28;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(cx + 15, 20);
    ctx.lineTo(cx + 12, 66);
    ctx.lineTo(cx - 12, 66);
    ctx.lineTo(cx - 15, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9f1239';
    ctx.beginPath();
    ctx.moveTo(cx, 5);
    ctx.lineTo(cx + 14, 20);
    ctx.lineTo(cx + 11, 65);
    ctx.lineTo(cx, 65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd95a';
    ctx.fillRect(cx - 3, 18, 6, 44);
    ctx.beginPath();
    ctx.moveTo(cx, 4);
    ctx.lineTo(cx + 15, 20);
    ctx.lineTo(cx + 12, 66);
    ctx.lineTo(cx - 12, 66);
    ctx.lineTo(cx - 15, 20);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.roundRect(cx - 21, 64, 42, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a1d1f';
    ctx.fillRect(cx - 4.5, 73, 9, 13);
    ctx.strokeRect(cx - 4.5, 73, 9, 13);
  });
}

function drawEnemies(scene: Phaser.Scene): void {
  // 1. Translucent Emerald Slime
  makeHdTex(scene, 'cb-enemy-slime', 64, 58, (ctx) => {
    const cx = 32;
    ctx.fillStyle = '#22a858';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(8, 44);
    ctx.quadraticCurveTo(6, 12, cx, 10);
    ctx.quadraticCurveTo(58, 12, 56, 44);
    ctx.quadraticCurveTo(cx, 52, 8, 44);
    ctx.closePath();
    ctx.fill();

    // Bright lime inner jelly core
    ctx.fillStyle = '#5bf06e';
    ctx.beginPath();
    ctx.ellipse(cx - 2, 28, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy top-left highlight + bubbles
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(21, 20, 7, 3.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(184,255,190,0.65)';
    ctx.beginPath();
    ctx.arc(42, 26, 3.5, 0, Math.PI * 2);
    ctx.arc(46, 35, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Outline
    ctx.beginPath();
    ctx.moveTo(8, 44);
    ctx.quadraticCurveTo(6, 12, cx, 10);
    ctx.quadraticCurveTo(58, 12, 56, 44);
    ctx.quadraticCurveTo(cx, 52, 8, 44);
    ctx.closePath();
    ctx.stroke();

    // Cute fierce eyes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(cx - 8, 32, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 8, 32, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 9, 30.8, 1.2, 0, Math.PI * 2);
    ctx.arc(cx + 7, 30.8, 1.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Spiky Goblin Raider
  makeHdTex(scene, 'cb-enemy-goblin', 70, 68, (ctx) => {
    const cx = 34;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    // Pointed horizontal ears
    ctx.fillStyle = '#68b848';
    ctx.beginPath();
    ctx.moveTo(cx - 12, 24);
    ctx.lineTo(4, 18);
    ctx.lineTo(cx - 10, 32);
    ctx.closePath();
    ctx.moveTo(cx + 12, 24);
    ctx.lineTo(64, 18);
    ctx.lineTo(cx + 10, 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Leather vest body
    ctx.fillStyle = '#8c5230';
    ctx.beginPath();
    ctx.roundRect(cx - 14, 34, 28, 24, 7);
    ctx.fill();
    ctx.stroke();
    // Crimson scarf
    ctx.fillStyle = '#d93848';
    ctx.beginPath();
    ctx.roundRect(cx - 15, 32, 30, 8, 4);
    ctx.fill();
    ctx.stroke();

    // Head + leather hood
    celCircle(ctx, cx, 23, 14, '#68b848', '#428231', '#a3e67a', 2.6);
    ctx.fillStyle = '#6b3a22';
    ctx.beginPath();
    ctx.arc(cx, 20, 15, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing yellow eyes
    ctx.fillStyle = INK;
    ctx.fillRect(cx - 10, 22, 8, 5);
    ctx.fillRect(cx + 2, 22, 8, 5);
    ctx.fillStyle = '#ffe84d';
    ctx.fillRect(cx - 8, 23.5, 4, 2.5);
    ctx.fillRect(cx + 4, 23.5, 4, 2.5);

    // Jagged dagger on right
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(cx + 22, 20);
    ctx.lineTo(cx + 28, 42);
    ctx.lineTo(cx + 18, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 3. Armored Bone Knight
  makeHdTex(scene, 'cb-enemy-knight', 76, 76, (ctx) => {
    const cx = 38;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    // Heavy dark steel torso + pauldrons
    ctx.fillStyle = '#4c5473';
    ctx.beginPath();
    ctx.roundRect(cx - 19, 36, 38, 30, 8);
    ctx.fill();
    ctx.stroke();
    celCircle(ctx, cx - 21, 42, 9, '#4c5473', '#2c3147', '#9aa7cc', 2.6);
    celCircle(ctx, cx + 21, 42, 9, '#4c5473', '#2c3147', '#9aa7cc', 2.6);

    // Ivory ribcage plate
    ctx.fillStyle = '#f2ead8';
    for (let ry = 42; ry <= 56; ry += 6) {
      ctx.beginPath();
      ctx.roundRect(cx - 11, ry, 22, 4, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Curved bull horns
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.moveTo(cx - 12, 16);
    ctx.quadraticCurveTo(cx - 26, 6, cx - 22, 2);
    ctx.quadraticCurveTo(cx - 14, 8, cx - 8, 12);
    ctx.closePath();
    ctx.moveTo(cx + 12, 16);
    ctx.quadraticCurveTo(cx + 26, 6, cx + 22, 2);
    ctx.quadraticCurveTo(cx + 14, 8, cx + 8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Skull helm + glowing cyan eyes
    celCircle(ctx, cx, 23, 15, '#3b425c', '#222638', '#9aa7cc', 2.8);
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.roundRect(cx - 10, 17, 20, 15, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(cx - 8, 21, 6, 5);
    ctx.fillRect(cx + 2, 21, 6, 5);
    ctx.fillStyle = '#42f5ff';
    ctx.fillRect(cx - 6.5, 22.5, 3, 2.5);
    ctx.fillRect(cx + 3.5, 22.5, 3, 2.5);
  });
}

function drawBosses(scene: Phaser.Scene): void {
  const specs: Record<BiomeId, { mantle: string; armor: string; core: string; coreRim: string; horn: string }> = {
    meadow: { mantle: '#2d1a3d', armor: '#4c1d95', core: '#ffe26a', coreRim: '#ff5a1f', horn: '#f2ead8' },
    tundra: { mantle: '#1c2e54', armor: '#0369a1', core: '#ffffff', coreRim: '#42f5ff', horn: '#8ef4ff' },
    caldera: { mantle: '#362433', armor: '#7f1d1d', core: '#fff5b8', coreRim: '#ff8811', horn: '#fb923c' },
  };
  (Object.keys(specs) as BiomeId[]).forEach((biome) => {
    const s = specs[biome];
    makeHdTex(scene, `cb-boss-${biome}`, 144, 144, (ctx) => {
      const cx = 72;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;

      // Floating dark mantle
      ctx.fillStyle = s.mantle;
      ctx.beginPath();
      ctx.moveTo(cx - 46, 54);
      ctx.quadraticCurveTo(cx - 62, 102, cx - 44, 134);
      ctx.lineTo(cx - 20, 120);
      ctx.lineTo(cx, 136);
      ctx.lineTo(cx + 20, 120);
      ctx.lineTo(cx + 44, 134);
      ctx.quadraticCurveTo(cx + 62, 102, cx + 46, 54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Massive armored chest & spiked pauldrons
      ctx.fillStyle = s.armor;
      ctx.beginPath();
      ctx.roundRect(cx - 38, 52, 76, 58, 16);
      ctx.fill();
      ctx.stroke();
      celCircle(ctx, cx - 42, 64, 17, s.armor, s.mantle, '#e2e8f0', 3.2);
      celCircle(ctx, cx + 42, 64, 17, s.armor, s.mantle, '#e2e8f0', 3.2);

      // Glowing magma / frost chest core
      const glow = ctx.createRadialGradient(cx, 82, 4, cx, 82, 26);
      glow.addColorStop(0, s.core);
      glow.addColorStop(0.55, s.coreRim);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, 82, 26, 0, Math.PI * 2);
      ctx.fill();
      celCircle(ctx, cx, 82, 12, s.core, s.coreRim, '#ffffff', 2.4);

      // Curved giant horns
      ctx.fillStyle = s.horn;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 30);
      ctx.quadraticCurveTo(cx - 56, 16, cx - 44, 4);
      ctx.quadraticCurveTo(cx - 26, 14, cx - 10, 22);
      ctx.closePath();
      ctx.moveTo(cx + 18, 30);
      ctx.quadraticCurveTo(cx + 56, 16, cx + 44, 4);
      ctx.quadraticCurveTo(cx + 26, 14, cx + 10, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crowned horned head + blazing eyes
      celCircle(ctx, cx, 42, 23, s.mantle, '#12081e', s.armor, 3.2);
      ctx.fillStyle = s.coreRim;
      ctx.beginPath();
      ctx.moveTo(cx - 14, 38);
      ctx.lineTo(cx - 4, 42);
      ctx.lineTo(cx - 12, 46);
      ctx.closePath();
      ctx.moveTo(cx + 14, 38);
      ctx.lineTo(cx + 4, 42);
      ctx.lineTo(cx + 12, 46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 11, 41, 4, 2.5);
      ctx.fillRect(cx + 7, 41, 4, 2.5);
    });
  });
}

function drawWorldPropsAndPads(scene: Phaser.Scene): void {
  // Blazing Fireball + Parried Chrono Comet
  makeHdTex(scene, 'cb-fireball', 44, 44, (ctx) => {
    const g = ctx.createRadialGradient(22, 22, 4, 22, 22, 21);
    g.addColorStop(0, '#fff6bd');
    g.addColorStop(0.45, '#ff851b');
    g.addColorStop(0.8, '#ff2e4c');
    g.addColorStop(1, 'rgba(255,46,76,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(22, 22, 21, 0, Math.PI * 2);
    ctx.fill();
    celCircle(ctx, 22, 22, 12, '#ff851b', '#d92338', '#fff6bd', 2.4);
  });

  makeHdTex(scene, 'cb-fireball-parried', 50, 50, (ctx) => {
    const g = ctx.createRadialGradient(25, 25, 4, 25, 25, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#42f5ff');
    g.addColorStop(0.8, '#ffd95a');
    g.addColorStop(1, 'rgba(66,245,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(25, 25, 24, 0, Math.PI * 2);
    ctx.fill();
    celCircle(ctx, 25, 25, 13, '#42f5ff', '#1f8fff', '#ffffff', 2.4);
  });

  // Wooden Loot Crate
  makeHdTex(scene, 'cb-crate', 48, 48, (ctx) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#b87338';
    ctx.beginPath();
    ctx.roundRect(6, 6, 36, 36, 5);
    ctx.fill();
    ctx.fillStyle = '#7d461c';
    ctx.fillRect(6, 28, 36, 14);
    ctx.strokeRect(6, 6, 36, 36);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(40, 40);
    ctx.moveTo(40, 8);
    ctx.lineTo(8, 40);
    ctx.stroke();
    // Iron corner brackets
    ctx.fillStyle = '#535c73';
    for (const [bx, by] of [[5, 5], [33, 5], [5, 33], [33, 33]]) {
      ctx.fillRect(bx, by, 10, 10);
      ctx.strokeRect(bx, by, 10, 10);
    }
  });

  // Time Hourglass Crystal (+3s)
  makeHdTex(scene, 'cb-time-crystal', 44, 54, (ctx) => {
    const cx = 22;
    const g = ctx.createRadialGradient(cx, 27, 4, cx, 27, 24);
    g.addColorStop(0, 'rgba(66,245,255,0.55)');
    g.addColorStop(1, 'rgba(66,245,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, 27, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#42f5ff';
    ctx.beginPath();
    ctx.moveTo(cx - 11, 11);
    ctx.lineTo(cx + 11, 11);
    ctx.lineTo(cx + 2, 27);
    ctx.lineTo(cx + 11, 43);
    ctx.lineTo(cx - 11, 43);
    ctx.lineTo(cx - 2, 27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.roundRect(cx - 14, 7, 28, 6, 3);
    ctx.roundRect(cx - 14, 41, 28, 6, 3);
    ctx.fill();
    ctx.stroke();
  });

  // Gold Coin, XP Orb, Chrono Shard
  makeHdTex(scene, 'cb-coin', 24, 24, (ctx) => {
    celCircle(ctx, 12, 12, 9, '#ffd95a', '#e59c24', '#fff6cf', 2.2);
    ctx.fillStyle = '#995312';
    ctx.fillRect(10.5, 7, 3, 10);
  });
  makeHdTex(scene, 'cb-xp-orb', 20, 20, (ctx) => {
    celCircle(ctx, 10, 10, 7.5, '#c084fc', '#7c3aed', '#ffffff', 2);
  });
  makeHdTex(scene, 'cb-shard', 28, 34, (ctx) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#42f5ff';
    ctx.beginPath();
    ctx.moveTo(14, 3);
    ctx.lineTo(24, 15);
    ctx.lineTo(14, 31);
    ctx.lineTo(4, 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(14, 6);
    ctx.lineTo(19, 15);
    ctx.lineTo(14, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Multi-dome stylized trees per biome
  const treeColors: Record<BiomeId, [string, string, string]> = {
    meadow: ['#46a852', '#2c7a44', '#8be060'],
    tundra: ['#3b8ea5', '#235d73', '#b8f0ff'],
    caldera: ['#46324a', '#241929', '#ff8833'],
  };
  (Object.keys(treeColors) as BiomeId[]).forEach((biome) => {
    const [mid, shade, hi] = treeColors[biome];
    makeHdTex(scene, `cb-tree-${biome}`, 96, 96, (ctx) => {
      ctx.fillStyle = 'rgba(24,16,43,0.34)';
      ctx.beginPath();
      ctx.ellipse(48, 82, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b3e26';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(41, 56, 14, 26, 4);
      ctx.fill();
      ctx.stroke();
      celCircle(ctx, 32, 48, 20, mid, shade, hi, 2.6);
      celCircle(ctx, 64, 48, 20, mid, shade, hi, 2.6);
      celCircle(ctx, 48, 34, 24, mid, shade, hi, 2.8);
    });
  });

  // 3 Walk-On Village Rune Pads
  const padSpecs: Array<[string, string, string, (ctx: CanvasRenderingContext2D) => void]> = [
    [
      'cb-pad-forge',
      '#ff8a2b',
      '#7c2d12',
      (ctx) => {
        // Anvil & glowing hammer
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(34, 54);
        ctx.lineTo(86, 54);
        ctx.lineTo(78, 66);
        ctx.lineTo(72, 66);
        ctx.lineTo(76, 80);
        ctx.lineTo(44, 80);
        ctx.lineTo(48, 66);
        ctx.lineTo(40, 66);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd95a';
        ctx.fillRect(50, 42, 20, 10);
        ctx.strokeRect(50, 42, 20, 10);
      },
    ],
    [
      'cb-pad-anvil',
      '#38a3ff',
      '#1e3a8a',
      (ctx) => {
        // Ornate kite shield
        ctx.fillStyle = '#38a3ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(42, 36);
        ctx.lineTo(78, 36);
        ctx.lineTo(78, 60);
        ctx.quadraticCurveTo(60, 84, 60, 84);
        ctx.quadraticCurveTo(42, 60, 42, 60);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd95a';
        ctx.fillRect(57, 42, 6, 32);
        ctx.fillRect(47, 52, 26, 6);
      },
    ],
    [
      'cb-pad-fountain',
      '#2ee88a',
      '#065f46',
      (ctx) => {
        // Healing emerald fountain basin
        celCircle(ctx, 60, 60, 26, '#94a3b8', '#475569', '#e2e8f0', 2.8);
        celCircle(ctx, 60, 60, 19, '#2ee88a', '#059669', '#bbf7d0', 2.2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(57, 49, 6, 22);
        ctx.fillRect(49, 57, 22, 6);
      },
    ],
  ];

  for (const [key, glowCol, darkCol, drawProp] of padSpecs) {
    makeHdTex(scene, key, 120, 120, (ctx) => {
      const g = ctx.createRadialGradient(60, 60, 18, 60, 60, 58);
      g.addColorStop(0, `${glowCol}55`);
      g.addColorStop(0.75, `${glowCol}28`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(60, 60, 58, 0, Math.PI * 2);
      ctx.fill();

      celCircle(ctx, 60, 60, 46, '#2b2442', '#1a142e', undefined, 3);
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(60, 60, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(60, 60, 33, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawProp(ctx);
    });
  }

  // Imposing Demon Gate Portal
  makeHdTex(scene, 'cb-gate', 150, 130, (ctx) => {
    const g = ctx.createRadialGradient(75, 72, 16, 75, 72, 72);
    g.addColorStop(0, 'rgba(255,46,76,0.75)');
    g.addColorStop(0.65, 'rgba(147,51,234,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(75, 72, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.fillStyle = '#33294d';
    ctx.beginPath();
    ctx.roundRect(22, 18, 106, 98, [52, 52, 8, 8]);
    ctx.fill();
    ctx.stroke();

    const pg = ctx.createRadialGradient(75, 74, 8, 75, 74, 42);
    pg.addColorStop(0, '#ffe26a');
    pg.addColorStop(0.5, '#ff2e4c');
    pg.addColorStop(1, '#3b0764');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(38, 34, 74, 78, [36, 36, 4, 4]);
    ctx.fill();
    ctx.strokeStyle = '#ff6b81';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // Chrono Shrine (Mid-run free blessing)
  makeHdTex(scene, 'cb-shrine', 90, 90, (ctx) => {
    const g = ctx.createRadialGradient(45, 45, 10, 45, 45, 44);
    g.addColorStop(0, 'rgba(255,217,90,0.65)');
    g.addColorStop(1, 'rgba(66,245,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(45, 45, 44, 0, Math.PI * 2);
    ctx.fill();
    celCircle(ctx, 45, 52, 26, '#3b2e5e', '#1e1638', '#7c6aa6', 2.8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#ffd95a';
    ctx.beginPath();
    ctx.moveTo(45, 10);
    ctx.lineTo(62, 42);
    ctx.lineTo(45, 62);
    ctx.lineTo(28, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#42f5ff';
    ctx.beginPath();
    ctx.arc(45, 38, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

function drawSeamlessBiomeGrounds(scene: Phaser.Scene): void {
  const configs: Record<BiomeId, { base: string; patch1: string; patch2: string; tufts: string; accent: string[] }> = {
    meadow: { base: '#499e4c', patch1: '#5db856', patch2: '#398043', tufts: '#2e6b38', accent: ['#ffe566', '#ff85b3', '#fff7e6'] },
    tundra: { base: '#8bc8e0', patch1: '#bce5f5', patch2: '#6ea8c7', tufts: '#5287a8', accent: ['#e0f7ff', '#42f5ff'] },
    caldera: { base: '#3d2d3d', patch1: '#4f3a4f', patch2: '#2b1f2c', tufts: '#201521', accent: ['#ff6b1a', '#ffd452'] },
  };

  (Object.keys(configs) as BiomeId[]).forEach((biome, bi) => {
    const key = `cb-ground-${biome}`;
    if (scene.textures.exists(key)) return;
    const size = 512;
    const tex = scene.textures.createCanvas(key, size, size);
    if (!tex) return;
    const ctx = tex.getContext();
    const cfg = configs[biome];
    const rand = mulberry32(901 + bi * 313);

    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, size, size);

    // Seamless wrapped organic patches (zero grid lines!)
    const wrapDraw = (x: number, y: number, fn: (ox: number, oy: number) => void) => {
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) fn(x + dx, y + dy);
      }
    };

    for (let i = 0; i < 28; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rx = 28 + rand() * 54;
      const ry = 20 + rand() * 38;
      const rot = rand() * Math.PI;
      ctx.fillStyle = i % 2 === 0 ? cfg.patch1 : cfg.patch2;
      ctx.globalAlpha = 0.36;
      wrapDraw(px, py, (ox, oy) => {
        ctx.beginPath();
        ctx.ellipse(ox, oy, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;

    // Hand-drawn grass / snow / crack tufts
    ctx.strokeStyle = cfg.tufts;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 85; i++) {
      const tx = rand() * size;
      const ty = rand() * size;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 4, ty - 8);
      ctx.moveTo(tx + 3, ty + 1);
      ctx.lineTo(tx + 7, ty - 7);
      ctx.stroke();
    }

    // Sparse natural wildflowers / crystals / embers
    for (let i = 0; i < 16; i++) {
      const fx = 12 + rand() * (size - 24);
      const fy = 12 + rand() * (size - 24);
      ctx.fillStyle = cfg.accent[i % cfg.accent.length]!;
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.refresh();
  });
}

function drawUiIconsAndLogo(scene: Phaser.Scene): void {
  // 6 Custom HD Vector Blessing Medallions (ZERO Emoji!)
  const blessDraw: Record<BlessingId, { ring: string; fn: (ctx: CanvasRenderingContext2D) => void }> = {
    whirlwind: {
      ring: '#42f5ff',
      fn: (ctx) => {
        ctx.strokeStyle = '#42f5ff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(36, 36, 20, 0.3, Math.PI * 1.75);
        ctx.stroke();
        ctx.strokeStyle = '#ffd95a';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(36, 36, 12, 1.2, Math.PI * 2.5);
        ctx.stroke();
      },
    },
    'thunder-dash': {
      ring: '#ffd95a',
      fn: (ctx) => {
        ctx.fillStyle = '#ffd95a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(40, 12);
        ctx.lineTo(22, 38);
        ctx.lineTo(35, 38);
        ctx.lineTo(30, 60);
        ctx.lineTo(50, 32);
        ctx.lineTo(37, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      },
    },
    'fireball-parry': {
      ring: '#42f5ff',
      fn: (ctx) => {
        ctx.fillStyle = '#215185';
        ctx.strokeStyle = '#9ff9ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(36, 13);
        ctx.lineTo(55, 22);
        ctx.quadraticCurveTo(54, 45, 36, 57);
        ctx.quadraticCurveTo(18, 45, 17, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff6cf';
        ctx.beginPath();
        ctx.moveTo(36, 22);
        ctx.lineTo(39, 33);
        ctx.lineTo(49, 36);
        ctx.lineTo(39, 39);
        ctx.lineTo(36, 49);
        ctx.lineTo(33, 39);
        ctx.lineTo(23, 36);
        ctx.lineTo(33, 33);
        ctx.closePath();
        ctx.fill();
      },
    },
    'vampiric-edge': {
      ring: '#ff3b5c',
      fn: (ctx) => {
        ctx.fillStyle = '#ff3b5c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(36, 56);
        ctx.bezierCurveTo(14, 42, 14, 22, 26, 20);
        ctx.bezierCurveTo(32, 19, 36, 25, 36, 27);
        ctx.bezierCurveTo(36, 25, 40, 19, 46, 20);
        ctx.bezierCurveTo(58, 22, 58, 42, 36, 56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      },
    },
    'twin-echo': {
      ring: '#c45cff',
      fn: (ctx) => {
        ctx.strokeStyle = '#c45cff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(30, 36, 18, -1.0, 1.0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(40, 36, 18, -1.0, 1.0);
        ctx.stroke();
      },
    },
    'chrono-freeze': {
      ring: '#38bdf8',
      fn: (ctx) => {
        ctx.strokeStyle = '#42f5ff';
        ctx.lineWidth = 3.5;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(36, 36);
          ctx.lineTo(36 + Math.cos(a) * 20, 36 + Math.sin(a) * 20);
          ctx.stroke();
        }
        celCircle(ctx, 36, 36, 7, '#ffffff', '#42f5ff', undefined, 2);
      },
    },
  };

  (Object.keys(blessDraw) as BlessingId[]).forEach((id) => {
    const b = blessDraw[id];
    makeHdTex(scene, `cb-bless-${id}`, 72, 72, (ctx) => {
      celCircle(ctx, 36, 36, 32, '#241842', '#140c29', undefined, 3);
      ctx.strokeStyle = b.ring;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(36, 36, 28, 0, Math.PI * 2);
      ctx.stroke();
      b.fn(ctx);
    });
  });

  // Clean HUD icons
  makeHdTex(scene, 'cb-icon-play', 28, 28, (ctx) => {
    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(24, 14);
    ctx.lineTo(6, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  makeHdTex(scene, 'cb-icon-pause', 28, 28, (ctx) => {
    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(5, 4, 7, 20, 2);
    ctx.roundRect(16, 4, 7, 20, 2);
    ctx.fill();
    ctx.stroke();
  });

  makeHdTex(scene, 'cb-icon-sound-on', 28, 28, (ctx) => {
    ctx.fillStyle = '#fff6cf';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.lineTo(10, 10);
    ctx.lineTo(17, 5);
    ctx.lineTo(17, 23);
    ctx.lineTo(10, 18);
    ctx.lineTo(4, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#42f5ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(17, 14, 5, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17, 14, 9, -0.7, 0.7);
    ctx.stroke();
  });

  makeHdTex(scene, 'cb-icon-sound-off', 28, 28, (ctx) => {
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.lineTo(10, 10);
    ctx.lineTo(17, 5);
    ctx.lineTo(17, 23);
    ctx.lineTo(10, 18);
    ctx.lineTo(4, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ff2e4c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 9);
    ctx.lineTo(26, 19);
    ctx.moveTo(26, 9);
    ctx.lineTo(20, 19);
    ctx.stroke();
  });

  makeHdTex(scene, 'cb-icon-star', 24, 24, (ctx) => {
    ctx.fillStyle = '#ffd95a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(15, 9);
    ctx.lineTo(22, 12);
    ctx.lineTo(15, 15);
    ctx.lineTo(12, 22);
    ctx.lineTo(9, 15);
    ctx.lineTo(2, 12);
    ctx.lineTo(9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Metallic Chiseled Title Logo (`cb-logo`)
  makeHdTex(scene, 'cb-logo', 740, 210, (ctx) => {
    const glow = ctx.createRadialGradient(370, 96, 18, 370, 96, 310);
    glow.addColorStop(0, 'rgba(66,245,255,0.28)');
    glow.addColorStop(0.5, 'rgba(255,217,90,0.14)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 740, 210);

    // Sweeping Chrono Sword behind title
    ctx.save();
    ctx.translate(390, 96);
    ctx.rotate(-0.1);
    ctx.fillStyle = INK;
    ctx.fillRect(-300, -12, 600, 24);
    const bl = ctx.createLinearGradient(-290, 0, 290, 0);
    bl.addColorStop(0, '#9eb8d9');
    bl.addColorStop(0.5, '#ffffff');
    bl.addColorStop(1, '#42f5ff');
    ctx.fillStyle = bl;
    ctx.fillRect(-292, -6, 584, 12);
    ctx.restore();

    // Cyan-Gold Chrono Crest on left
    celCircle(ctx, 64, 96, 44, '#1a1130', '#100920', undefined, 5);
    ctx.strokeStyle = '#42f5ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 96, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd95a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 96);
    ctx.lineTo(64, 74);
    ctx.moveTo(64, 96);
    ctx.lineTo(80, 106);
    ctx.stroke();

    // Chiseled Gold "CHRONO BLADE"
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px "Trebuchet MS", "Arial Black", system-ui, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.strokeStyle = INK;
    ctx.strokeText('CHRONO BLADE', 420, 104);
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#4a210a';
    ctx.strokeText('CHRONO BLADE', 420, 99);
    const tg = ctx.createLinearGradient(0, 58, 0, 134);
    tg.addColorStop(0, '#fff6b8');
    tg.addColorStop(0.45, '#ffd042');
    tg.addColorStop(0.82, '#e59c24');
    tg.addColorStop(1, '#c96b10');
    ctx.fillStyle = tg;
    ctx.fillText('CHRONO BLADE', 420, 96);

    // Subtitle ribbon
    ctx.fillStyle = 'rgba(24, 16, 43, 0.94)';
    ctx.strokeStyle = '#ffd95a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(190, 152, 460, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 16px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fff6cf';
    ctx.fillText('SLASH THE HORDE  •  PARRY THE DEMON LORD', 420, 170);
  });
}

export function ensureChronoBladeArt(scene: Phaser.Scene): void {
  drawHeroBody(scene);
  drawWeapons(scene);
  drawEnemies(scene);
  drawBosses(scene);
  drawWorldPropsAndPads(scene);
  drawSeamlessBiomeGrounds(scene);
  drawUiIconsAndLogo(scene);
}
