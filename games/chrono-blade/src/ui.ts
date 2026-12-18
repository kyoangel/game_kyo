import Phaser from 'phaser';
import { markButtonTap } from '@gf/game-kit';

export interface FantasyPanelOpts {
  fillTop?: number;
  fillBottom?: number;
  border?: number;
  alpha?: number;
  depth?: number;
  scrollFactor?: number;
}

/** Draws a cohesive cel-shaded twilight-violet & warm-gold fantasy UI plaque (zero flat SaaS boxes). */
export function drawFantasyPanel(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  w: number,
  h: number,
  opts: FantasyPanelOpts = {},
): Phaser.GameObjects.Graphics {
  const fillTop = opts.fillTop ?? 0x2b1e4a;
  const fillBottom = opts.fillBottom ?? 0x1a1130;
  const border = opts.border ?? 0xffd95a;
  const alpha = opts.alpha ?? 0.96;
  const r = 12;

  const g = scene.add.graphics();
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);

  // Deep cel drop shadow
  g.fillStyle(0x0b0618, 0.58);
  g.fillRoundedRect(x, y + 6, w, h, r);

  // Outer twilight-indigo ink outline
  g.fillStyle(0x18102b, 1);
  g.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, r + 2);

  // Metallic gold bevel rim
  g.fillStyle(border, 1);
  g.fillRoundedRect(x, y, w, h, r);

  // Inner ink hairline
  g.fillStyle(0x18102b, 1);
  g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, r - 2);

  // Gradient-feel dual-tone twilight fill
  g.fillStyle(fillTop, alpha);
  g.fillRoundedRect(x + 5, y + 5, w - 10, Math.round((h - 10) * 0.55), r - 3);
  g.fillStyle(fillBottom, alpha);
  g.fillRoundedRect(x + 5, y + 5 + Math.round((h - 10) * 0.45), w - 10, Math.round((h - 10) * 0.55), r - 3);

  // Soft top specular gleam
  g.fillStyle(0xffffff, 0.12);
  g.fillRoundedRect(x + 10, y + 7, w - 20, 5, 3);

  if (opts.depth !== undefined) g.setDepth(opts.depth);
  if (opts.scrollFactor !== undefined) g.setScrollFactor(opts.scrollFactor);
  return g;
}

export interface FantasyButtonOpts {
  width: number;
  height: number;
  fill?: number;
  shade?: number;
  border?: number;
  textColor?: string;
  fontSize?: number;
  iconKey?: string;
  iconScale?: number;
  depth?: number;
  scrollFactor?: number;
  disabled?: boolean;
  onClick: (pointer: Phaser.Input.Pointer) => void;
}

/** Glossy cel-shaded fantasy CTA button with hover lift, press detent, and TitleScene-safe markButtonTap. */
export function addFantasyButton(
  scene: Phaser.Scene,
  cx: number,
  cy: number,
  label: string,
  opts: FantasyButtonOpts,
): Phaser.GameObjects.Container {
  const { width: w, height: h, onClick } = opts;
  const fill = opts.fill ?? 0xf08c18;
  const shade = opts.shade ?? 0x995312;
  const border = opts.border ?? 0xffd95a;
  const textColor = opts.textColor ?? '#fff6cf';
  const fontSize = opts.fontSize ?? 24;
  const disabled = opts.disabled ?? false;

  const container = scene.add.container(cx, cy);
  if (opts.depth !== undefined) container.setDepth(opts.depth);
  if (opts.scrollFactor !== undefined) container.setScrollFactor(opts.scrollFactor);

  const bg = scene.add.graphics();
  const drawFace = (pressed: boolean, hovered: boolean): void => {
    bg.clear();
    const ox = -w / 2;
    const oy = -h / 2 + (pressed ? 3 : 0);
    const r = 12;

    if (!pressed) {
      bg.fillStyle(0x18102b, 0.85);
      bg.fillRoundedRect(ox - 2, oy + 5, w + 4, h + 2, r + 1);
    }
    bg.fillStyle(0x18102b, 1);
    bg.fillRoundedRect(ox - 3, oy - 3, w + 6, h + 6, r + 2);
    bg.fillStyle(disabled ? 0x475569 : hovered ? 0xffffff : border, 1);
    bg.fillRoundedRect(ox, oy, w, h, r);
    bg.fillStyle(disabled ? 0x1e293b : shade, 1);
    bg.fillRoundedRect(ox + 3, oy + 3, w - 6, h - 6, r - 2);
    bg.fillStyle(disabled ? 0x263349 : fill, 1);
    bg.fillRoundedRect(ox + 3, oy + 3, w - 6, h - 11, r - 2);

    // Top glossy specular capsule
    bg.fillStyle(0xffffff, disabled ? 0.06 : hovered ? 0.36 : 0.24);
    bg.fillRoundedRect(ox + 12, oy + 6, w - 24, Math.max(6, Math.round(h * 0.24)), 5);
  };
  drawFace(false, false);
  container.add(bg);

  let iconObj: Phaser.GameObjects.Image | null = null;
  if (opts.iconKey && scene.textures.exists(opts.iconKey)) {
    iconObj = scene.add.image(0, -1, opts.iconKey).setScale(opts.iconScale ?? 0.5);
    container.add(iconObj);
  }

  const txt = scene.add
    .text(0, -1, label, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color: disabled ? '#64748b' : textColor,
      stroke: '#18102b',
      strokeThickness: 5,
    })
    .setOrigin(0.5);
  container.add(txt);

  if (iconObj && label.length > 0) {
    const gap = 10;
    const iw = iconObj.displayWidth;
    const total = iw + gap + txt.width;
    iconObj.setX(-total / 2 + iw / 2);
    txt.setX(-total / 2 + iw + gap + txt.width / 2);
  }

  const hit = scene.add.zone(0, 0, w, h)
    .setScrollFactor(container.scrollFactorX, container.scrollFactorY)
    .setInteractive({ useHandCursor: !disabled });
  container.add(hit);

  hit.on('pointerover', () => {
    if (!disabled) drawFace(false, true);
  });
  hit.on('pointerout', () => {
    drawFace(false, false);
  });
  hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    markButtonTap(scene);
    if (disabled) return;
    drawFace(true, true);
    txt.setY(2);
    iconObj?.setY(2);
    scene.time.delayedCall(90, () => {
      if (!container.active) return;
      drawFace(false, false);
      txt.setY(-1);
      iconObj?.setY(-1);
    });
    onClick(pointer);
  });

  return container;
}
