import Phaser from 'phaser';
import { getKit } from '@gf/game-kit';
import { ensureExtraArt } from './art.ts';
import { createBossEvoRig, getBossEvo, type BossEvoRig } from './bossEvo.ts';
import { getChapterForLoop } from './chapters.ts';
import { activeHeroCharacter, defaultMeta, resolveHeroAppearance, sanitizeMeta, type MetaSave } from './meta.ts';
import { ensureHeroAppearance, ensurePixelArt } from './pixelArt.ts';
import { META_SAVE_KEY } from './PlayScene.ts';
import { TITLE_META_EVENT } from './titleExtras.ts';

/** Retro 16-bit fantasy landscape backdrop synced with the player's current Skin and Chapter Boss. */
export function heroTitleBackdrop(scene: Phaser.Scene): void {
  ensurePixelArt(scene);
  ensureExtraArt(scene);
  const kit = getKit(scene);
  const { width, height } = scene.scale;

  const g = scene.add.graphics();
  const drawBackdrop = (
    groundColor: number,
    roadOuter: number,
    roadInner: number,
    skyTop = 0x13092b,
    skyMid = 0x4c1d57,
    skyHorizon = 0x9a3412,
  ): void => {
    g.clear();
    // Smooth multi-band 16-bit twilight sky
    const bands = [
      { y: 0, h: height * 0.16, color: skyTop },
      { y: height * 0.16, h: height * 0.14, color: 0x1e1042 },
      { y: height * 0.3, h: height * 0.14, color: 0x2e1554 },
      { y: height * 0.44, h: height * 0.13, color: skyMid },
      { y: height * 0.57, h: height * 0.11, color: skyHorizon },
      { y: height * 0.68, h: height * 0.32, color: groundColor },
    ];
    for (const b of bands) {
      g.fillStyle(b.color, 1);
      g.fillRect(0, b.y, width, b.h + 2);
    }

    // Glowing moon & horizon aura
    g.fillStyle(0xfef08a, 0.09);
    g.fillCircle(width * 0.18, height * 0.22, 68);
    g.fillStyle(0xfef08a, 0.2);
    g.fillCircle(width * 0.18, height * 0.22, 42);
    g.fillStyle(0xfef9c3, 0.92);
    g.fillCircle(width * 0.18, height * 0.22, 24);
    g.fillStyle(skyTop, 0.95);
    g.fillCircle(width * 0.18 + 10, height * 0.22 - 4, 21);

    // Subtle distant castle crimson horizon glow
    g.fillStyle(0xf43f5e, 0.14);
    g.fillCircle(width - 150, height * 0.6, 130);

    // Distant mountain silhouette layer (far)
    g.fillStyle(0x161138, 0.72);
    g.fillTriangle(-40, height * 0.68, 170, height * 0.36, 390, height * 0.68);
    g.fillTriangle(260, height * 0.68, 540, height * 0.32, 830, height * 0.68);
    g.fillTriangle(690, height * 0.68, 980, height * 0.34, 1290, height * 0.68);

    // Midground ridge layer
    g.fillStyle(0x1e1b4b, 0.9);
    g.fillTriangle(40, height * 0.68, 250, height * 0.45, 480, height * 0.68);
    g.fillTriangle(380, height * 0.68, 650, height * 0.42, 940, height * 0.68);
    g.fillTriangle(820, height * 0.68, 1100, height * 0.44, 1340, height * 0.68);

    // Ground horizon trim & subtle grass tufts
    g.fillStyle(0x09050f, 0.35);
    g.fillRect(0, height * 0.68, width, 6);
    g.fillStyle(0xffffff, 0.06);
    for (let gx = 20; gx < width; gx += 48) {
      g.fillRect(gx, height * 0.71 + ((gx * 7) % 18), 8, 4);
      g.fillRect(gx + 16, height * 0.87 + ((gx * 11) % 24), 10, 4);
    }

    // Layered cobblestone road
    g.fillStyle(0x09050f, 0.45);
    g.fillRect(0, height * 0.78 - 4, width, 54);
    g.fillStyle(roadOuter, 0.92);
    g.fillRect(0, height * 0.78, width, 46);
    g.fillStyle(roadInner, 0.75);
    g.fillRect(0, height * 0.79 + 2, width, 26);
    g.fillStyle(0xfef9c3, 0.14);
    for (let rx = 18; rx < width; rx += 56) {
      g.fillRect(rx, height * 0.79 + 6 + ((rx / 56) % 2) * 10, 18, 6);
    }
  };

  drawBackdrop(0x14532d, 0x92400e, 0xb45309);

  // Twinkling pixel stars
  const starCoords = [
    [90, 56], [260, 96], [360, 44], [520, 82], [740, 50],
    [890, 108], [1040, 68], [1180, 122], [160, 168], [1120, 182], [620, 132], [950, 46],
  ];
  starCoords.forEach(([sx, sy], i) => {
    const star = scene.add.rectangle(sx, sy, i % 3 === 0 ? 5 : 3, i % 3 === 0 ? 5 : 3, 0xfef08a, 0.85).setDepth(1);
    scene.tweens.add({
      targets: star,
      alpha: 0.2,
      duration: 900 + (i % 4) * 350,
      delay: i * 140,
      yoyo: true,
      repeat: -1,
    });
  });

  // Ambient drifting golden fireflies along the fantasy road
  for (let i = 0; i < 14; i++) {
    const fx = 80 + ((i * 93) % (width - 160));
    const fy = height * 0.56 + ((i * 57) % Math.round(height * 0.34));
    const mote = scene.add.circle(fx, fy, i % 2 === 0 ? 3 : 2, i % 3 === 0 ? 0x38bdf8 : 0xfef08a, 0.7).setDepth(3);
    scene.tweens.add({
      targets: mote,
      x: fx + (i % 2 === 0 ? 28 : -28),
      y: fy - 18 - (i % 3) * 10,
      alpha: 0.15,
      duration: 1800 + (i % 5) * 420,
      delay: i * 160,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  scene.add.image(155, height * 0.66, 'px-village').setScale(1.4).setDepth(2);
  scene.add.image(width - 150, height * 0.61, 'px-castle').setScale(1.25).setDepth(2);

  const hero = scene.add.image(275, height * 0.78, 'px-hero-0').setScale(1.65).setDepth(5);
  const boss = scene.add.image(width - 270, height * 0.75, 'px-demon-0').setScale(1.25).setFlipX(true).setDepth(5);
  let heroFrames: [string, string] = ['px-hero-0', 'px-hero-1'];
  let heroRunFrame: 0 | 1 = 0;
  let bossRig: BossEvoRig | null = null;

  const heroRunTimer = scene.time.addEvent({
    delay: 280,
    loop: true,
    callback: () => {
      if (!alive || !hero.active) return;
      heroRunFrame = heroRunFrame === 0 ? 1 : 0;
      hero.setTexture(heroFrames[heroRunFrame]);
    },
  });
  scene.tweens.add({
    targets: boss,
    y: boss.y - 10,
    duration: 600,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    onUpdate: () => bossRig?.syncPosition(boss.x, boss.y),
  });

  const scan = scene.add.graphics().setDepth(8);
  scan.fillStyle(0x000000, 0.08);
  for (let y = 0; y < height; y += 6) scan.fillRect(0, y, width, 2);

  // Sync hero Skin, current Chapter Boss (+ Episode I..V evolution!), and ground biome from saved meta
  let alive = true;
  const applyMetaVisuals = (meta: MetaSave): void => {
    if (!alive || !hero.active || !boss.active) return;
    const { weaponLook, armorLook, shieldLook } = resolveHeroAppearance(meta);
    heroFrames = ensureHeroAppearance(scene, weaponLook, armorLook, shieldLook, activeHeroCharacter(meta));
    hero.setTexture(heroFrames[heroRunFrame]);

    const stage = getChapterForLoop(meta.loop);
    const ch = stage.chapter;
    const evo = getBossEvo(stage.episodeIndex);
    boss.setTexture(`px-${ch.bossKind}-0`);
    bossRig?.destroy();
    bossRig = createBossEvoRig(scene, boss, evo, { baseScale: 1.25, depthBehind: 4, depthFront: 6 });
    bossRig.syncPosition(boss.x, boss.y);
    drawBackdrop(ch.zoneColors[0], ch.roadOuter, ch.roadInner, evo.skyTop, evo.skyMid, evo.skyHorizon);
  };

  scene.events.on(TITLE_META_EVENT, applyMetaVisuals);
  scene.events.once('shutdown', () => {
    alive = false;
    heroRunTimer.remove(false);
    bossRig?.destroy();
    bossRig = null;
    scene.events.off(TITLE_META_EVENT, applyMetaVisuals);
  });
  void kit.save
    .getJSON<unknown>(META_SAVE_KEY, null)
    .then((raw) => applyMetaVisuals(sanitizeMeta(raw ?? defaultMeta())))
    .catch(() => {});
}
