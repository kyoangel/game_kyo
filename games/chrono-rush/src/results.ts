import Phaser from 'phaser';
import { addButton, getKit, type ResultsContext } from '@gf/game-kit';
import { drawRpgPanel } from './rpgUi.ts';
import { getBoostSpec } from './boosts.ts';
import { formatChapterTitle, getChapterForLoop } from './chapters.ts';
import { playDefeatJingle, playVictoryFanfare } from './fanfare.ts';
import {
  BOSS_RUSH_UNLOCK_LOOP,
  defaultMeta,
  HARD_MODE_LOOP,
  isBoostsUnlocked,
  rebuyLastBoosts,
  recordBossRushClear,
  recordStageClear,
  sanitizeMeta,
  toggleAutoRebuyBoosts,
  type MetaSave,
  type RunSummary,
} from './meta.ts';
import { LAST_RUN_KEY, META_SAVE_KEY, RUN_MODE_KEY } from './PlayScene.ts';

/** Custom RPG Results panel in GameOverScene's right column: commits Crystals & Loop, adds Camp + [R] Retry. */
export function heroResults(scene: Phaser.Scene, ctx: ResultsContext): void {
  const kit = getKit(scene);
  const { width, height } = scene.scale;
  const cx = ctx.cx ?? width / 2;
  const cy = ctx.landscape ? height * 0.5 : height * 0.66;
  const font = kit.theme.font;

  const summary = scene.game.registry.get(LAST_RUN_KEY) as RunSummary | undefined;
  const isBossRush = summary?.runMode === 'bossRush';
  const isVictory = summary?.bossSlain === true;
  const isStage25Clear = !isBossRush && isVictory && summary?.loop === HARD_MODE_LOOP - 1;
  const isStage50Clear = !isBossRush && isVictory && summary?.loop === BOSS_RUSH_UNLOCK_LOOP - 1;

  let latestMeta: MetaSave = defaultMeta();
  let alive = true;
  scene.events.once('shutdown', () => {
    alive = false;
  });

  let metaReady: Promise<MetaSave> = kit.save.getJSON<unknown>(META_SAVE_KEY, null).then((raw) => {
    let meta = sanitizeMeta(raw);
    if (summary) {
      meta = { ...meta, crystals: meta.crystals + summary.crystalsEarned };
      if (isBossRush) {
        meta = recordBossRushClear(meta, summary.bossRushSlain ?? 0).meta;
      } else if (summary.bossSlain) {
        meta = recordStageClear(meta, summary.loop, summary.timeLeft);
      }
      latestMeta = meta;
      return kit.save.setJSON(META_SAVE_KEY, meta).then(() => meta);
    }
    latestMeta = meta;
    return meta;
  });

  if (summary) {
    scene.game.registry.set(LAST_RUN_KEY, undefined);
    if (summary.bossSlain || (isBossRush && (summary.bossRushSlain ?? 0) > 0)) {
      if (!summary.fanfarePlayed) playVictoryFanfare(kit.audio.muted);
    } else {
      if (!summary.fanfarePlayed) playDefeatJingle(kit.audio.muted);
    }
  }

  const panelW = 580;
  const panelH = 490;
  const accent = summary?.bossSlain || (isBossRush && (summary?.bossRushSlain ?? 0) > 0) ? 0xfacc15 : 0xf43f5e;
  drawRpgPanel(scene, cx, cy, panelW, panelH, { fill: 0x160d2e, border: accent });

  const defeatHeadingKey =
    summary?.heroCharacter === 'goddess'
      ? 'defeated.goddess'
      : summary?.heroCharacter === 'prince'
        ? 'defeated.prince'
        : 'defeated';
  const headingKey = isBossRush
    ? 'bossRush.resultsTitle'
    : summary?.reason === 'victory'
      ? 'victory'
      : summary?.reason === 'defeated'
        ? defeatHeadingKey
        : 'timeUp';
  scene.add
    .text(cx, cy - 190, kit.t(headingKey), {
      fontFamily: font,
      fontSize: '36px',
      fontStyle: 'bold',
      color: summary?.bossSlain || isBossRush ? '#facc15' : '#fda4af',
      stroke: '#09050f',
      strokeThickness: 6,
    })
    .setOrigin(0.5);

  if (summary && isBossRush) {
    const slain = summary.bossRushSlain ?? 0;
    const best = summary.bossRushBestSlain ?? slain;
    const loadoutStr =
      summary.equippedWeapon && summary.equippedArmor
        ? `${kit.t(`weapon.${summary.equippedWeapon}`)} / ${kit.t(`armor.${summary.equippedArmor}`)}`
        : '-';
    const rows: Array<[string, string]> = [
      [kit.t('bossRush.statSlain'), `${slain}${summary.bossRushNewBest ? '  ★ NEW!' : ''}`],
      [kit.t('bossRush.statBest'), `${best}`],
      [kit.t('bossRush.statLoadout'), loadoutStr],
    ];
    rows.forEach(([k, v], i) => {
      const ry = cy - 96 + i * 54;
      scene.add.rectangle(cx, ry, 496, 42, 0x1e1b4b, 0.88);
      scene.add.text(cx - 226, ry, k, { fontFamily: font, fontSize: '18px', color: '#cbd5e1' }).setOrigin(0, 0.5);
      const valColor = i === 0 ? '#facc15' : '#ffffff';
      scene.add
        .text(cx + 226, ry, v, {
          fontFamily: font,
          fontSize: i === 2 ? '16px' : '22px',
          fontStyle: 'bold',
          color: valColor,
        })
        .setOrigin(1, 0.5);
    });
    scene.add
      .text(cx, cy + 96, kit.t('bossRush.buildTip'), {
        fontFamily: font,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#7dd3fc',
        align: 'center',
        wordWrap: { width: 520 },
      })
      .setOrigin(0.5);
  } else if (summary) {
    const curStage = getChapterForLoop(summary.loop);
    const nextStage = getChapterForLoop(summary.loop + 1);
    const truePrefix = kit.t('chapter.truePrefix');
    const curTitle = formatChapterTitle(kit.t(`chapter.${curStage.chapter.id}`), curStage.isTrueMode, truePrefix);
    const nextTitle = formatChapterTitle(kit.t(`chapter.${nextStage.chapter.id}`), nextStage.isTrueMode, truePrefix);
    const sameChapter = curStage.chapter.id === nextStage.chapter.id && curStage.isTrueMode === nextStage.isTrueMode;
    const stageDisplay = !summary.bossSlain
      ? `${curTitle} ${curStage.roman}`
      : sameChapter
        ? `${curTitle} ${curStage.roman} → ${nextStage.roman}`
        : `→ ${nextTitle} ${nextStage.roman} ★`;
    const medalStr = summary.medal ? `★ ${summary.medal}  (${summary.timeLeft.toFixed(1)}s)` : null;
    const rows: Array<[string, string]> = [
      [kit.t('statLv'), `LV ${summary.level}`],
      [kit.t('statKills'), `${summary.kills}`],
      [kit.t('statLoop'), stageDisplay],
      [kit.t('statCrystals'), `+${summary.crystalsEarned} 💎`],
    ];
    if (medalStr) rows.push([kit.t('statMedal'), medalStr]);
    rows.forEach(([k, v], i) => {
      const ry = cy - 118 + i * 44;
      scene.add.rectangle(cx, ry, 496, 36, 0x1e1b4b, 0.88);
      scene.add.text(cx - 226, ry, k, { fontFamily: font, fontSize: '18px', color: '#cbd5e1' }).setOrigin(0, 0.5);
      const valColor =
        i === 3 ? '#38bdf8' : i === 4 ? (summary.medal === 'S' ? '#facc15' : summary.medal === 'A' ? '#38bdf8' : '#e2e8f0') : i === 2 && summary.bossSlain ? '#facc15' : '#ffffff';
      scene.add
        .text(cx + 226, ry, v, {
          fontFamily: font,
          fontSize: i === 2 ? '17px' : '20px',
          fontStyle: 'bold',
          color: valColor,
        })
        .setOrigin(1, 0.5);
    });

    if (summary.bossSlain && summary.loop === BOSS_RUSH_UNLOCK_LOOP - 1) {
      scene.add
        .text(cx, cy + 98, kit.t('stages.bossRushUnlocked'), {
          fontFamily: font,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#facc15',
          align: 'center',
          wordWrap: { width: 520 },
        })
        .setOrigin(0.5);
    } else if (summary.bossSlain && summary.loop === HARD_MODE_LOOP - 1) {
      scene.add
        .text(cx, cy + 98, kit.t('stages.hardModeUnlocked'), {
          fontFamily: font,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#facc15',
          align: 'center',
          wordWrap: { width: 520 },
        })
        .setOrigin(0.5);
    } else if (summary.skinsUnlocked.length > 0) {
      scene.add
        .text(cx, cy + 92, `★ ${kit.t('skinUnlocked')}: ${summary.skinsUnlocked.join(', ')}`, {
          fontFamily: font,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#facc15',
        })
        .setOrigin(0.5);
    } else if (summary.defeatTip) {
      scene.add
        .text(cx, cy + 102, kit.t(summary.defeatTip), {
          fontFamily: font,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#7dd3fc',
          align: 'center',
          wordWrap: { width: 520 },
        })
        .setOrigin(0.5);
    }
  }

  // Auto-rebuy previous run's Pre-Run Boosts checkbox (Adventure Hard Mode 26+, checked by default!)
  if (!isBossRush && !isStage25Clear && !isStage50Clear) {
    void metaReady.then((meta) => {
      if (!alive || !isBoostsUnlocked(meta) || meta.lastRunBoosts.length === 0) return;
      const icons = meta.lastRunBoosts.map((id) => getBoostSpec(id).icon).join('');
      const totalCost = meta.lastRunBoosts.reduce((acc, id) => acc + getBoostSpec(id).cost, 0);
      const pill = scene.add
        .rectangle(cx, cy + 128, 496, 34, 0x1e1b4b, 0.92)
        .setStrokeStyle(2, meta.autoRebuyBoosts ? 0x22c55e : 0x475569)
        .setInteractive({ useHandCursor: true });
      const label = scene.add
        .text(cx, cy + 128, '', {
          fontFamily: font,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#bbf7d0',
        })
        .setOrigin(0.5);

      const syncCheckbox = (): void => {
        const on = latestMeta.autoRebuyBoosts;
        pill.setStrokeStyle(2, on ? 0x22c55e : 0x475569);
        label.setColor(on ? '#bbf7d0' : '#94a3b8');
        label.setText(`${on ? '☑' : '☐'} ${kit.t('results.autoRebuy')} (${icons} • ${totalCost} ${kit.t('crystals')})`);
      };
      syncCheckbox();

      pill.on('pointerup', () => {
        if (busy) return;
        kit.audio.sfx('click');
        latestMeta = toggleAutoRebuyBoosts(latestMeta);
        syncCheckbox();
        metaReady = metaReady.then(() => kit.save.setJSON(META_SAVE_KEY, latestMeta).then(() => latestMeta));
      });
    });
  }

  let busy = false;
  const retryNow = (): void => {
    if (busy) return;
    busy = true;
    kit.audio.sfx('medal');
    scene.game.registry.set(RUN_MODE_KEY, isBossRush ? 'bossRush' : 'normal');
    void metaReady
      .then((meta) => {
        if (!isBossRush && latestMeta.autoRebuyBoosts && latestMeta.lastRunBoosts.length > 0) {
          const { meta: nextMeta, rebought } = rebuyLastBoosts({ ...meta, autoRebuyBoosts: latestMeta.autoRebuyBoosts });
          if (rebought.length > 0) {
            latestMeta = nextMeta;
            return kit.save.setJSON(META_SAVE_KEY, nextMeta);
          }
        }
        return undefined;
      })
      .finally(() => {
        void kit.retry();
      });
  };

  addButton(scene, cx - 134, cy + 186, kit.t('camp'), {
    width: 244,
    height: 60,
    fill: 0x0284c7,
    fontSize: 24,
    onClick: () => {
      if (busy) return;
      busy = true;
      kit.audio.sfx('click');
      kit.goTo('Camp');
    },
  });

  if (isStage25Clear) {
    // Clearing Stage 25 requires returning to Title (or Camp) instead of jumping straight into Loop 26,
    // so the player receives the Fallen Goddess unlock celebration on the Title Screen!
    addButton(scene, cx + 134, cy + 186, kit.t('homeBtn'), {
      width: 244,
      height: 60,
      fill: 0xd97706,
      fontSize: 24,
      onClick: () => {
        if (busy) return;
        busy = true;
        kit.audio.sfx('medal');
        kit.goTo('GKTitle');
      },
    });
  } else if (isStage50Clear) {
    // Clearing Stage 50 unlocks Boss Rush Mode — invite the player straight into the gauntlet!
    addButton(scene, cx + 134, cy + 186, `🔥 ${kit.t('bossRush.btn')}`, {
      width: 244,
      height: 60,
      fill: 0x991b1b,
      textColor: 0xfef08a,
      fontSize: 23,
      onClick: () => {
        if (busy) return;
        busy = true;
        kit.audio.sfx('medal');
        scene.game.registry.set(RUN_MODE_KEY, 'bossRush');
        void kit.retry();
      },
    });
  } else {
    addButton(scene, cx + 134, cy + 186, kit.t(isBossRush ? 'bossRush.again' : isVictory ? 'nextLoop' : 'playAgain'), {
      width: 244,
      height: 60,
      fill: isBossRush ? 0x991b1b : isVictory ? 0xd97706 : 0x16a34a,
      fontSize: 22,
      onClick: retryNow,
    });

    // Hotkey [R] for instant retry on Results screen (supports Zhuyin IME too)
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R' || e.key === 'ㄐ') {
        e.preventDefault();
        window.removeEventListener('keydown', onKey, true);
        retryNow();
      }
    };
    window.addEventListener('keydown', onKey, true);
    scene.events.once('shutdown', () => window.removeEventListener('keydown', onKey, true));
  }
}
