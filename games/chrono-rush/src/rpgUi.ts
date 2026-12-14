import Phaser from 'phaser';
import { markButtonTap } from '@gf/game-kit';

export interface RpgPanelOpts {
  fill?: number;
  fillAlpha?: number;
  border?: number;
  innerBorder?: number;
  rivets?: boolean;
  depth?: number;
  scrollFactor?: number;
}

/**
 * Draws a beveled 16-bit RPG stone/wood/slate frame with double border, inner top highlight,
 * and corner rivets so every panel matches the pixel-art world instead of flat web cards.
 */
export function drawRpgPanel(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  w: number,
  h: number,
  opts: RpgPanelOpts = {},
): Phaser.GameObjects.Graphics {
  const fill = opts.fill ?? 0x160f2e;
  const fillAlpha = opts.fillAlpha ?? 0.96;
  const border = opts.border ?? 0xfacc15;
  const innerBorder = opts.innerBorder ?? 0x3b2d66;
  const rivets = opts.rivets ?? true;

  const g = scene.add.graphics();
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);

  // Drop shadow
  g.fillStyle(0x06030d, 0.55);
  g.fillRect(x + 4, y + 5, w, h);

  // Outer dark outline
  g.fillStyle(0x09050f, 1);
  g.fillRect(x - 3, y - 3, w + 6, h + 6);

  // Metallic/gold border rim
  g.fillStyle(border, 1);
  g.fillRect(x, y, w, h);

  // Inner dark separator
  g.fillStyle(0x09050f, 1);
  g.fillRect(x + 3, y + 3, w - 6, h - 6);

  // Panel body fill
  g.fillStyle(fill, fillAlpha);
  g.fillRect(x + 5, y + 5, w - 10, h - 10);

  // Subtle top bevel highlight & bottom inner shadow
  g.fillStyle(0xffffff, 0.08);
  g.fillRect(x + 5, y + 5, w - 10, 4);
  g.fillStyle(0x000000, 0.25);
  g.fillRect(x + 5, y + h - 9, w - 10, 4);

  // Inner accent hairline
  g.lineStyle(1, innerBorder, 0.7);
  g.strokeRect(x + 7, y + 7, w - 14, h - 14);

  // Corner pixel rivets
  if (rivets) {
    const r = 4;
    const pts = [
      [x + 6, y + 6],
      [x + w - 10, y + 6],
      [x + 6, y + h - 10],
      [x + w - 10, y + h - 10],
    ];
    for (const [rx, ry] of pts) {
      g.fillStyle(0x09050f, 1);
      g.fillRect(rx - 1, ry - 1, r + 2, r + 2);
      g.fillStyle(border, 0.9);
      g.fillRect(rx, ry, r, r);
    }
  }

  if (opts.depth !== undefined) g.setDepth(opts.depth);
  if (opts.scrollFactor !== undefined) g.setScrollFactor(opts.scrollFactor);
  return g;
}

export interface RpgButtonOpts {
  width: number;
  height: number;
  fill?: number;
  border?: number;
  textColor?: string;
  fontSize?: number;
  iconKey?: string;
  iconScale?: number;
  keycap?: string;
  depth?: number;
  scrollFactor?: number;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Beveled 16-bit RPG button with hover lift, press detent, optional pixel icon & keycap badge.
 * Always calls `markButtonTap(scene)` so TitleScene's global tap-to-start never misfires!
 */
export function addRpgButton(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  label: string,
  opts: RpgButtonOpts,
): Phaser.GameObjects.Container {
  const { width: w, height: h, onClick } = opts;
  const fill = opts.fill ?? 0x16a34a;
  const border = opts.border ?? 0xfef08a;
  const textColor = opts.textColor ?? '#ffffff';
  const fontSize = opts.fontSize ?? 22;
  const disabled = opts.disabled ?? false;

  const container = scene.add.container(cx, cy);
  if (opts.depth !== undefined) container.setDepth(opts.depth);
  if (opts.scrollFactor !== undefined) container.setScrollFactor(opts.scrollFactor);

  const bg = scene.add.graphics();
  const drawFace = (pressed: boolean, hovered: boolean): void => {
    bg.clear();
    const ox = -w / 2;
    const oy = -h / 2 + (pressed ? 2 : 0);
    // Drop shadow
    if (!pressed) {
      bg.fillStyle(0x06030d, 0.65);
      bg.fillRect(ox - 2, oy + 4, w + 4, h + 2);
    }
    // Outer dark pixel outline
    bg.fillStyle(0x09050f, 1);
    bg.fillRect(ox - 3, oy - 3, w + 6, h + 6);
    // Colored border rim
    bg.fillStyle(disabled ? 0x475569 : hovered ? 0xffffff : border, 1);
    bg.fillRect(ox, oy, w, h);
    // Main button fill
    bg.fillStyle(disabled ? 0x1e293b : fill, 1);
    bg.fillRect(ox + 3, oy + 3, w - 6, h - 6);
    // Top specular highlight + bottom bevel shadow
    bg.fillStyle(0xffffff, hovered && !disabled ? 0.28 : 0.18);
    bg.fillRect(ox + 3, oy + 3, w - 6, Math.max(4, Math.round(h * 0.22)));
    bg.fillStyle(0x000000, 0.28);
    bg.fillRect(ox + 3, oy + h - 7, w - 6, 4);
  };
  drawFace(false, false);
  container.add(bg);

  // Optional keycap badge on far left
  let textOffsetX = 0;
  if (opts.keycap) {
    const kw = Math.max(28, opts.keycap.length * 10 + 14);
    const kh = Math.min(28, h - 14);
    const kx = -w / 2 + 12 + kw / 2;
    const kg = scene.add.graphics();
    kg.fillStyle(0x09050f, 1);
    kg.fillRect(kx - kw / 2 - 1, -kh / 2 - 1, kw + 2, kh + 4);
    kg.fillStyle(0x1e293b, 1);
    kg.fillRect(kx - kw / 2, -kh / 2, kw, kh);
    kg.lineStyle(2, 0xfacc15, 0.9);
    kg.strokeRect(kx - kw / 2, -kh / 2, kw, kh);
    container.add(kg);
    container.add(
      scene.add
        .text(kx, 0, opts.keycap, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#fef08a',
        })
        .setOrigin(0.5),
    );
    textOffsetX += kw / 2 + 6;
  }

  // Optional pixel icon
  let iconObj: Phaser.GameObjects.Image | null = null;
  if (opts.iconKey && scene.textures.exists(opts.iconKey)) {
    iconObj = scene.add.image(0, 0, opts.iconKey).setScale(opts.iconScale ?? 1);
    container.add(iconObj);
  }

  const txt = scene.add
    .text(textOffsetX, 0, label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: disabled ? '#64748b' : textColor,
      stroke: '#09050f',
      strokeThickness: 4,
    })
    .setOrigin(0.5);
  container.add(txt);

  if (iconObj) {
    const iconW = iconObj.displayWidth;
    const gap = 10;
    const totalW = iconW + gap + txt.width;
    iconObj.setX(textOffsetX - totalW / 2 + iconW / 2);
    txt.setX(textOffsetX - totalW / 2 + iconW + gap + txt.width / 2);
  }

  const hit = scene.add.zone(0, 0, w, h)
    .setScrollFactor(container.scrollFactorX, container.scrollFactorY)
    .setInteractive({ useHandCursor: !disabled });
  container.add(hit);

  hit.on('pointerover', () => {
    if (disabled) return;
    drawFace(false, true);
  });
  hit.on('pointerout', () => {
    drawFace(false, false);
  });
  hit.on('pointerdown', () => {
    markButtonTap(scene);
    if (disabled) return;
    drawFace(true, true);
    txt.setY(2);
    iconObj?.setY(2);
    scene.time.delayedCall(90, () => {
      if (!container.active) return;
      drawFace(false, false);
      txt.setY(0);
      iconObj?.setY(0);
    });
    onClick();
  });

  return container;
}

/** Tactile 16-bit 3D keycap visual for onboarding & HUD skill dock. */
export function drawKeycap(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  opts: { w?: number; h?: number; accent?: number; fontSize?: number } = {},
): Phaser.GameObjects.Container {
  const w = opts.w ?? Math.max(36, label.length * 10 + 18);
  const h = opts.h ?? 32;
  const accent = opts.accent ?? 0x38bdf8;
  const g = scene.add.graphics();
  g.fillStyle(0x09050f, 1);
  g.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 7);
  g.fillStyle(0x0f172a, 1);
  g.fillRect(-w / 2, -h / 2 + 3, w, h);
  g.fillStyle(0x1e293b, 1);
  g.fillRect(-w / 2, -h / 2, w, h - 2);
  g.lineStyle(2, accent, 0.95);
  g.strokeRect(-w / 2, -h / 2, w, h - 2);
  g.fillStyle(0xffffff, 0.14);
  g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 4);

  const t = scene.add
    .text(0, -1, label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: `${opts.fontSize ?? 14}px`,
      fontStyle: 'bold',
      color: '#fef9c3',
    })
    .setOrigin(0.5);

  return scene.add.container(x, y, [g, t]);
}
