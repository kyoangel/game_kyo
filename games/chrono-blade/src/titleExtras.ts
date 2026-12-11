import Phaser from 'phaser';
import { getKit, type TitleExtrasContext } from '@gf/game-kit';
import { META_KEY } from './PlayScene.ts';
import { defaultMeta, sanitizeMeta } from './sim.ts';
import { addFantasyButton, drawFantasyPanel } from './ui.ts';

/** Dominant glossy PLAY CTA + clean secondary CAMP button (zero first-boot clutter!). */
export function chronoBladeTitleExtras(scene: Phaser.Scene, ctx: TitleExtrasContext): void {
  const kit = getKit(scene);
  const { width, height } = ctx;
  const cx = width / 2;

  const playBtn = addFantasyButton(scene, cx, height * 0.49, kit.t('playBtn'), {
    width: 320,
    height: 78,
    fill: 0xf08c18,
    shade: 0x995312,
    border: 0xffd95a,
    textColor: '#fff6cf',
    fontSize: 34,
    iconKey: 'cb-icon-play',
    iconScale: 0.62,
    depth: 22,
    onClick: () => {
      kit.audio.sfx('medal');
      kit.start();
    },
  });
  scene.tweens.add({ targets: playBtn, scale: 1.04, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  addFantasyButton(scene, cx, height * 0.62, kit.t('campBtn'), {
    width: 230,
    height: 52,
    fill: 0x3b2868,
    shade: 0x1e1338,
    border: 0x42f5ff,
    textColor: '#e2e8f0',
    fontSize: 21,
    depth: 21,
    onClick: () => {
      kit.audio.sfx('click');
      kit.goTo('Camp');
    },
  });

  // Show Shards & Loop badge cleanly once the player has earned Shards or cleared Loop 1
  let alive = true;
  scene.events.once('shutdown', () => {
    alive = false;
  });
  void kit.save
    .getJSON<unknown>(META_KEY, null)
    .then((raw) => {
      if (!alive) return;
      const meta = sanitizeMeta(raw ?? defaultMeta());
      if (meta.shards <= 0 && meta.highestLoop <= 1) return;
      drawFantasyPanel(scene, 114, 46, 174, 48, { border: 0x42f5ff, depth: 20 });
      scene.add.image(56, 46, 'cb-shard').setScale(0.62).setDepth(21);
      scene.add
        .text(80, 46, `${meta.shards}`, {
          fontFamily: kit.theme.font,
          fontSize: '23px',
          fontStyle: 'bold',
          color: '#42f5ff',
          stroke: '#18102b',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5)
        .setDepth(21);
    })
    .catch(() => {});
}
