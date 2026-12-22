import type Phaser from 'phaser';
import { getKit, type ResultsContext } from '@gf/game-kit';
import { LAST_RUN_KEY, META_KEY } from './PlayScene.ts';
import { formatCounterLine, formatRunTime, formatSkillLine, lossProgress, nextCampUnlock, saveRunRewards } from './results-state.ts';
import { DEFAULT_TIER } from './difficulty.ts';
import type { RunSummary } from './sim.ts';
import { addFantasyButton, drawFantasyPanel } from './ui.ts';

const RESULTS_ARM_DELAY_MS = 1000;

export function chronoBladeResults(scene: Phaser.Scene, ctx: ResultsContext): void {
  const kit = getKit(scene);
  const { width, height } = scene.scale;
  const cx = ctx.cx ?? width / 2;
  const cy = ctx.landscape ? height * 0.5 : height * 0.65;
  const font = kit.theme.font;
  const summary = scene.game.registry.get(LAST_RUN_KEY) as RunSummary | undefined;
  scene.game.registry.set(LAST_RUN_KEY, undefined);

  const won = summary?.won === true;
  const accent = won ? 0xffd95a : 0xff2e4c;
  drawFantasyPanel(scene, cx, cy, 560, 460, { border: accent, depth: 10 });

  const headingKey = summary?.reason === 'victory' ? 'victory' : summary?.reason === 'defeat' ? 'defeated' : 'timeUp';
  scene.add
    .text(cx, cy - 196, kit.t(headingKey), {
      fontFamily: font,
      fontSize: '36px',
      fontStyle: 'bold',
      color: won ? '#ffd95a' : '#ff6b81',
      stroke: '#18102b',
      strokeThickness: 6,
    })
    .setName('cb-results-title')
    .setOrigin(0.5)
    .setDepth(12);

  drawFantasyPanel(scene, cx, cy - 153, 156, 28, { border: accent, depth: 11 });
  scene.add.text(cx, cy - 153, kit.t(`tier.${summary?.tier ?? DEFAULT_TIER}`), {
    fontFamily: font, fontSize: '16px', fontStyle: 'bold', color: '#fff6cf',
  }).setName('cb-results-tier').setOrigin(0.5).setDepth(12);

  const rows: Array<[string, string, string]> = [
    ['statElapsed', formatRunTime(summary?.activeSeconds ?? 0), '#ffffff'],
    ['statKills', `${summary?.kills ?? 0}`, '#ffffff'],
    ['statShards', `+${summary?.shardsEarned ?? 0}`, '#42f5ff'],
    ['statBest', `${ctx.best}`, '#ffd95a'],
  ];
  rows.forEach(([key, value, color], i) => {
    const ry = cy - 118 + i * 36;
    scene.add.rectangle(cx, ry, 470, 32, 0x140c29, 0.85).setStrokeStyle(1, 0x44326e).setDepth(11);
    scene.add.text(cx - 210, ry, kit.t(key), { fontFamily: font, fontSize: '18px', color: '#cbd5e1' }).setOrigin(0, 0.5).setDepth(12);
    scene.add.text(cx + 210, ry, value, { fontFamily: font, fontSize: '22px', fontStyle: 'bold', color }).setOrigin(1, 0.5).setDepth(12);
  });

  const addLine = (name: string, offset: number, label: string, color: string, fontSize = '20px'): void => {
    const line = scene.add.text(cx, cy + offset, label, { fontFamily: font, fontSize, color })
      .setName(name).setOrigin(0.5).setDepth(12);
    if (line.width > 500) line.setScale(500 / line.width);
  };
  if (summary) {
    const parry = kit.t('resultsParry')
      .replace('{perfect}', String(summary.perfectParries ?? 0))
      .replace('{iai}', String(summary.iais ?? 0))
      .replace('{blocks}', String(summary.blocks))
      .replace('{breaks}', String(summary.chronoBreaks))
      .replace('{rate}', String(Math.round(summary.perfectRate * 100)));
    addLine('cb-results-parry', 21, parry, '#8fe9ff', '17px');
    addLine('cb-results-skill', 43, formatSkillLine(kit.t('resultsSkill'), summary), '#cbd5e1', '18px');
    addLine('cb-results-counter', 65, formatCounterLine(kit.t('resultsCounter'), summary), '#ffd95a', '16px');
    const skills = (summary.skills ?? []).map(skill => kit.t(`skill.${skill}.name`));
    const skillLabel = skills.length > 0 ? kit.t('ownedSkills').replace('{skills}', skills.join(' · ')) : kit.t('noOwnedSkills');
    addLine('cb-results-owned-skills', 85, skillLabel, '#8fe9ff', '16px');
    const progress = lossProgress(summary);
    if (progress) {
      addLine('cb-results-progress', 105, kit.t(progress.key).replace('{n}', String(progress.value)), '#ffffff', '17px');
      if (progress.nearMissKey) addLine('cb-results-near-miss', 124, kit.t(progress.nearMissKey), '#ffd95a', '16px');
    }
  }

  let alive = true;
  let delayElapsed = false;
  let saved = !summary;
  let armed = false;
  let navigating = false;

  const navigate = (toCamp = false): void => {
    if (!alive || !armed || navigating) return;
    navigating = true;
    if (toCamp) {
      kit.audio.sfx('click');
      kit.goTo('Camp');
    } else {
      kit.audio.sfx('medal');
      kit.start();
    }
  };

  const arm = (): void => {
    if (!alive || !delayElapsed || !saved || armed) return;
    armed = true;
    addFantasyButton(scene, cx - 126, cy + 185, kit.t('campBtn'), {
      width: 214, height: 54, fill: 0x3b2868, shade: 0x1e1338, border: 0x42f5ff, fontSize: 20, depth: 12,
      onClick: () => navigate(true),
    });
    addFantasyButton(scene, cx + 126, cy + 185, kit.t(won ? 'nextLoop' : 'playAgain'), {
      width: 230, height: 54, fill: 0xf08c18, shade: 0x995312, border: 0xffd95a, fontSize: 20, depth: 12,
      onClick: () => navigate(),
    }).setName('cb-results-primary');
  };

  const timer = scene.time.delayedCall(RESULTS_ARM_DELAY_MS, () => {
    delayElapsed = true;
    arm();
  });
  if (summary) {
    void saveRunRewards(summary, () => kit.save.getJSON(META_KEY, null), (meta) => kit.save.setJSON(META_KEY, meta)).then((meta) => {
      if (!alive) return;
      const next = nextCampUnlock(meta);
      if (next) {
        const label = kit.t('resultsNextUnlock')
          .replace('{name}', kit.t(next.nameKey))
          .replace('{shards}', String(next.shardsToGo));
        addLine('cb-results-next-unlock', 144, label, '#ffd95a', '16px');
      }
      saved = true;
      arm();
    }, () => {
      if (!alive) return;
      addLine('cb-results-save-error', 144, kit.t('resultsSaveError'), '#ff899b', '16px');
      // A lost reward is better than a stuck screen: let the player move on.
      saved = true;
      arm();
    });
  }

  const onKey = (event: KeyboardEvent): void => {
    if (event.code === 'KeyR' && !event.repeat) navigate();
  };
  window.addEventListener('keydown', onKey, true);
  scene.events.once('shutdown', () => {
    alive = false;
    timer.remove();
    window.removeEventListener('keydown', onKey, true);
  });
}
