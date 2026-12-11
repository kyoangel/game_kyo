import Phaser from 'phaser';
import { getKit, type ResultsContext } from '@gf/game-kit';
import { LAST_RUN_KEY, META_KEY } from './PlayScene.ts';
import { defaultMeta, sanitizeMeta, type RunSummary } from './sim.ts';
import { addFantasyButton, drawFantasyPanel } from './ui.ts';

export function chronoBladeResults(scene: Phaser.Scene, ctx: ResultsContext): void {
  const kit = getKit(scene);
  const { width, height } = scene.scale;
  const cx = ctx.cx ?? width / 2;
  const cy = ctx.landscape ? height * 0.5 : height * 0.65;
  const font = kit.theme.font;

  const summary = scene.game.registry.get(LAST_RUN_KEY) as RunSummary | undefined;
  scene.game.registry.set(LAST_RUN_KEY, undefined);

  if (summary) {
    void kit.save.getJSON<unknown>(META_KEY, null).then((raw) => {
      const m = sanitizeMeta(raw ?? defaultMeta());
      const nextLoop = summary.won ? Math.max(m.highestLoop, summary.loop + 1) : m.highestLoop;
      return kit.save.setJSON(META_KEY, {
        ...m,
        shards: m.shards + summary.shardsEarned,
        highestLoop: nextLoop,
        selectedLoop: summary.won ? summary.loop + 1 : m.selectedLoop,
      });
    });
  }

  const won = summary?.won === true;
  const accent = won ? 0xffd95a : 0xff2e4c;
  drawFantasyPanel(scene, cx, cy, 560, 460, { border: accent, depth: 10 });

  const headingKey = summary?.reason === 'victory' ? 'victory' : summary?.reason === 'defeat' ? 'defeated' : 'timeUp';
  scene.add
    .text(cx, cy - 172, kit.t(headingKey), {
      fontFamily: font,
      fontSize: '36px',
      fontStyle: 'bold',
      color: won ? '#ffd95a' : '#ff6b81',
      stroke: '#18102b',
      strokeThickness: 6,
    })
    .setOrigin(0.5)
    .setDepth(12);

  if (summary) {
    const rows: Array<[string, string, string]> = [
      [kit.t('statKills'), `${summary.kills}`, '#ffffff'],
      [kit.t('statParries'), `${summary.parries}`, '#42f5ff'],
      [kit.t('statBoss'), `${Math.round(summary.bossDmgPct * 100)}%`, '#ffd95a'],
      [kit.t('statShards'), `+${summary.shardsEarned}`, '#42f5ff'],
    ];
    rows.forEach(([label, val, col], i) => {
      const ry = cy - 88 + i * 54;
      scene.add.rectangle(cx, ry, 470, 42, 0x140c29, 0.85).setStrokeStyle(1, 0x44326e).setDepth(11);
      scene.add.text(cx - 210, ry, label, { fontFamily: font, fontSize: '18px', fontStyle: 'bold', color: '#cbd5e1' }).setOrigin(0, 0.5).setDepth(12);
      scene.add.text(cx + 210, ry, val, { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color: col }).setOrigin(1, 0.5).setDepth(12);
    });
  }

  addFantasyButton(scene, cx - 126, cy + 162, kit.t('campBtn'), {
    width: 214,
    height: 54,
    fill: 0x3b2868,
    shade: 0x1e1338,
    border: 0x42f5ff,
    fontSize: 20,
    depth: 12,
    onClick: () => {
      kit.audio.sfx('click');
      kit.goTo('Camp');
    },
  });

  addFantasyButton(scene, cx + 126, cy + 162, kit.t(won ? 'nextLoop' : 'playAgain'), {
    width: 230,
    height: 54,
    fill: 0xf08c18,
    shade: 0x995312,
    border: 0xffd95a,
    fontSize: 20,
    depth: 12,
    onClick: () => {
      kit.audio.sfx('medal');
      kit.start();
    },
  });

  let alive = true;
  const onKey = (e: KeyboardEvent): void => {
    if (!alive) return;
    if (e.code === 'KeyR') {
      kit.audio.sfx('medal');
      kit.start();
    }
  };
  window.addEventListener('keydown', onKey, true);
  scene.events.once('shutdown', () => {
    alive = false;
    window.removeEventListener('keydown', onKey, true);
  });
}
