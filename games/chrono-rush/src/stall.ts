import type Phaser from 'phaser';
import { getKit, markButtonTap } from '@gf/game-kit';
import { quoteStall, STALL_ITEMS, type StallItem } from './economy.ts';
import { playLayout } from './layout.ts';
import { isTouchMobileViewport } from './mobile.ts';
import { drawRpgPanel } from './rpgUi.ts';
import type { HeroStats } from './systems.ts';

export function createStall(scene: Phaser.Scene, village: string, buy: (item: StallItem) => void) {
  const kit = getKit(scene);
  const touch = isTouchMobileViewport();
  const container = scene.add.container().setScrollFactor(0).setDepth(110);
  const panelWidth = touch ? 344 : 290;
  const rowHeight = touch ? 84 : 44;
  const gap = 6;
  const panelHeight = (rowHeight + gap) * 4 + 82;
  container.add(drawRpgPanel(scene, 0, 0, panelWidth, panelHeight, { fill: 0x160d2e, border: 0xc084fc }));
  const label = (x: number, y: number, value: string, size: number) => {
    const object = scene.add.text(x, y, value, { fontFamily: kit.theme.font, fontSize: size, color: '#fef9c3' }).setOrigin(0, 0.5);
    container.add(object);
    return object;
  };
  label(-panelWidth / 2 + 18, -panelHeight / 2 + 27, village, touch ? 26 : 24);
  const hint = label(-panelWidth / 2 + 18, panelHeight / 2 - 21, kit.t('stall.hint'), touch ? 22 : 17);
  const rows = STALL_ITEMS.map((item, index) => {
    const y = -panelHeight / 2 + 51 + rowHeight / 2 + (rowHeight + gap) * index;
    const bg = scene.add.rectangle(0, y, panelWidth - 34, rowHeight, 0x312e81).setScrollFactor(0).setInteractive({ useHandCursor: true });
    container.add(bg);
    const name = label(-panelWidth / 2 + 27, y, `${index + 1}  ${kit.t(`stall.${item}`)}`, touch ? 23 : 18);
    const price = label(panelWidth / 2 - 28, y, '', touch ? 22 : 17).setOrigin(1, 0.5);
    let pressed: number | undefined;
    bg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pressed = pointer.id;
      markButtonTap(scene);
    });
    bg.on('pointerout', () => { pressed = undefined; });
    bg.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pressed === pointer.id) buy(item);
      pressed = undefined;
    });
    return { item, bg, name, price };
  });
  const reflow = () => {
    const { width, height } = scene.scale;
    const lay = playLayout(width, height, touch);
    container.setPosition(touch && !lay.portrait ? width - panelWidth / 2 - 16 : lay.stallX,
      touch && !lay.portrait ? 329 : lay.stallY);
  };
  reflow();
  return {
    reflow,
    objects: [container],
    update(hero: HeroStats, timeLeft: number, refusal?: string) {
      hint.setText(refusal ?? kit.t('stall.hint'));
      for (const { item, bg, name, price } of rows) {
        const { price: cost, reason } = quoteStall(hero, item, timeLeft);
        bg.setFillStyle(reason ? 0x25243c : 0x312e81);
        name.setColor(reason ? '#a5a3b8' : '#fef9c3');
        price.setColor(reason ? '#a5a3b8' : '#fde68a');
        price.setText(reason ? kit.t(`stall.${reason}`) : cost === 0 ? kit.t('stall.free') : `${cost} s`);
      }
    },
    destroy: () => container.destroy(),
  };
}
