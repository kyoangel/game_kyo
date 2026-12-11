import Phaser from 'phaser';
import { ensureChronoBladeArt } from './art.ts';

/** Dramatic stylized 2D illustrated twilight backdrop for Chrono Blade's Title Screen. */
export function chronoBladeTitleBackdrop(scene: Phaser.Scene): void {
  ensureChronoBladeArt(scene);
  const { width, height } = scene.scale;
  const g = scene.add.graphics().setDepth(0);

  // Twilight violet-to-amber sky gradient bands
  const skyBands: Array<[number, number, number]> = [
    [0, 0.2, 0x120926],
    [0.2, 0.2, 0x1f1142],
    [0.4, 0.18, 0x3b175c],
    [0.58, 0.14, 0x8a3418],
    [0.72, 0.28, 0x265934],
  ];
  for (const [y0, h, col] of skyBands) {
    g.fillStyle(col, 1);
    g.fillRect(0, height * y0, width, height * h + 2);
  }

  // Diagonal volumetric golden sunbeams
  g.fillStyle(0xfff3b0, 0.06);
  g.fillTriangle(width * 0.18, 0, width * 0.36, 0, width * 0.56, height * 0.75);
  g.fillTriangle(width * 0.52, 0, width * 0.66, 0, width * 0.84, height * 0.75);

  // Glowing crescent moon
  g.fillStyle(0xfff6cf, 0.14);
  g.fillCircle(width * 0.16, height * 0.24, 58);
  g.fillStyle(0xfff6cf, 0.92);
  g.fillCircle(width * 0.16, height * 0.24, 28);
  g.fillStyle(0x120926, 1);
  g.fillCircle(width * 0.16 + 11, height * 0.24 - 4, 24);

  // Layered silhouetted mountain ridges
  g.fillStyle(0x1b1038, 0.85);
  g.fillTriangle(-40, height * 0.72, 220, height * 0.38, 480, height * 0.72);
  g.fillTriangle(320, height * 0.72, 640, height * 0.34, 960, height * 0.72);
  g.fillTriangle(780, height * 0.72, 1080, height * 0.36, 1340, height * 0.72);

  // Cobblestone road across foreground meadow
  g.fillStyle(0x18102b, 0.55);
  g.fillRect(0, height * 0.8 - 5, width, 66);
  g.fillStyle(0x7b8399, 0.95);
  g.fillRect(0, height * 0.8, width, 56);
  g.fillStyle(0x9ea6b8, 0.85);
  g.fillRect(0, height * 0.8 + 8, width, 34);

  // Left: Animated Chrono Knight with swinging glowing Sunblade!
  const heroX = 240;
  const heroY = height * 0.79;
  scene.add.ellipse(heroX, heroY + 38, 76, 22, 0x18102b, 0.42).setDepth(3);
  const cape = scene.add.image(heroX - 6, heroY + 10, 'cb-hero-cape').setScale(0.95).setDepth(4);
  const body = scene.add.image(heroX, heroY, 'cb-hero-body').setScale(0.95).setDepth(5);
  const sword = scene.add.image(heroX + 34, heroY + 4, 'cb-weapon-sunblade').setScale(0.9).setOrigin(0.5, 0.85).setRotation(0.45).setDepth(6);
  scene.tweens.add({ targets: [body, cape], y: '-=6', duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.tweens.add({ targets: sword, rotation: 0.72, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  // Right: Looming Horned Demon Overlord + Demon Gate aura!
  const bossX = width - 230;
  const bossY = height * 0.72;
  scene.add.image(bossX + 30, bossY - 20, 'cb-gate').setScale(0.75).setAlpha(0.75).setDepth(3);
  scene.add.ellipse(bossX, heroY + 40, 120, 30, 0x18102b, 0.48).setDepth(3);
  const boss = scene.add.image(bossX, bossY, 'cb-boss-meadow').setScale(0.72).setDepth(5);
  scene.tweens.add({ targets: boss, y: bossY - 12, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  // Drifting golden pollen & chrono cyan embers
  for (let i = 0; i < 18; i++) {
    const mx = 70 + ((i * 83) % (width - 140));
    const my = height * 0.25 + ((i * 61) % Math.round(height * 0.65));
    const mote = scene.add.circle(mx, my, i % 3 === 0 ? 3.5 : 2.2, i % 2 === 0 ? 0xffd95a : 0x42f5ff, 0.72).setDepth(7);
    scene.tweens.add({
      targets: mote,
      x: mx + (i % 2 === 0 ? 30 : -30),
      y: my - 26,
      alpha: 0.15,
      duration: 1800 + (i % 4) * 420,
      delay: i * 120,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
