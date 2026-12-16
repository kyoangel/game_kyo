import type Phaser from 'phaser';
import { addButton, fitScale, getKit } from '@gf/game-kit';
import { ensureBiomeTile } from './art.ts';
import { addRpgButton, drawRpgPanel } from './rpgUi.ts';
import { ARMOR_CATALOG, SHIELD_CATALOG, WEAPON_CATALOG } from './gear.ts';
import { formatChapterTitle, getBossRushStage, getChapterForLoop } from './chapters.ts';
import { playDefeatJingle, playVictoryFanfare } from './fanfare.ts';
import { isTouchMobileViewport } from './mobile.ts';
import { resultsLayout } from './layout.ts';
import {
  HARD_MODE_LOOP, MAX_ADVENTURE_LOOP, UPGRADES, activeHeroCharacter, isBoostsUnlocked, rebuyLastBoosts, recordBossRushClear,
  recordStageClear, resolveHeroAppearance, sanitizeMeta, selectStageLoop, toggleAutoRebuyBoosts, upgradeCost,
  type MetaSave, type RunSummary,
} from './meta.ts';
import { ensureHeroAppearance } from './pixelArt.ts';
import { LAST_RUN_KEY, META_SAVE_KEY, RUN_MODE_KEY } from './PlayScene.ts';

/** System fonts differ in width (Android, Linux), so a label shrinks rather than leave its button. */
function fitLabel(button: Phaser.GameObjects.Container, width: number): void {
  for (const child of button.list) {
    if (child.type !== 'Text') continue;
    const text = child as Phaser.GameObjects.Text;
    text.setScale(fitScale(text.width, width - 20));
  }
}

export function heroResults(scene: Phaser.Scene): void {
  const kit = getKit(scene);
  const summary = scene.registry.get(LAST_RUN_KEY) as RunSummary | undefined;
  scene.registry.remove(LAST_RUN_KEY);
  const rush = summary?.runMode === 'bossRush';
  const victory = summary?.bossSlain === true;
  const loop = summary?.loop ?? 1;
  const finale = victory && loop === MAX_ADVENTURE_LOOP;
  const mode = rush || finale ? 'bossRush' : 'normal';
  const accent = victory || rush ? 0xfacc15 : 0xfb7185;
  const stage = rush ? getBossRushStage((summary?.bossRushSlain ?? 0) + 1) : getChapterForLoop(loop);
  const chapter = stage.chapter;
  const links = kit.platform.lobbyUrl
    ? [['camp', 'Camp'], ['results.home', 'GKTitle'], ['gk.lobby', 'lobby']] as const
    : [['camp', 'Camp'], ['results.home', 'GKTitle']] as const;

  let alive = true;
  let busy = false;
  let data: { meta: MetaSave; previous: MetaSave } | undefined;
  let layer: Phaser.GameObjects.GameObject[] = [];
  const count = { value: 0 };
  const bonus = summary?.timeCrystals ?? 0;
  const conversion = () => `${bonus} s  →  +${Math.floor(count.value)} ${kit.t('crystals')}`;
  let crystalLine: Phaser.GameObjects.Text | undefined;
  scene.tweens.add({ targets: count, value: bonus, duration: 850, onUpdate: () => crystalLine?.setText(conversion()) });
  if (summary && !summary.fanfarePlayed) {
    (victory || (summary.bossRushSlain ?? 0) > 0 ? playVictoryFanfare : playDefeatJingle)(kit.audio.muted);
  }

  let ready = kit.save.getJSON<unknown>(META_SAVE_KEY, null).then(async (raw) => {
    const previous = sanitizeMeta(raw);
    let meta = previous;
    if (summary) {
      meta = { ...previous, crystals: previous.crystals + summary.crystalsEarned };
      if (rush) meta = recordBossRushClear(meta, summary.bossRushSlain ?? 0).meta;
      else if (victory) meta = recordStageClear(meta, loop, summary.timeLeft);
      await kit.save.setJSON(META_SAVE_KEY, meta);
    }
    data = { meta, previous };
    if (alive) render();
    return meta;
  });

  const navigate = async (destination?: 'Camp' | 'GKTitle' | 'lobby'): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      let meta = await ready;
      if (destination) {
        if (destination === 'lobby') await kit.backToLobby();
        else kit.goTo(destination);
        return;
      }
      const previous = meta;
      if (victory && !finale) meta = selectStageLoop(meta, loop + 1) ?? meta;
      if (mode === 'normal') meta = rebuyLastBoosts(meta).meta;
      if (meta !== previous) await kit.save.setJSON(META_SAVE_KEY, meta);
      scene.registry.set(RUN_MODE_KEY, mode);
      await kit.retry();
    } finally {
      if (alive) busy = false;
    }
  };

  function render(): void {
    layer.forEach((object) => object.destroy());
    const before = new Set(scene.children.list);
    const { width, height } = scene.scale;
    const lay = resultsLayout(width, height);
    const { cx, portrait } = lay;
    const touch = portrait || isTouchMobileViewport();
    const recovery = portrait && !victory;
    const canRebuy = Boolean(data && !rush && !finale && isBoostsUnlocked(data.meta) && data.meta.lastRunBoosts.length);
    const compactWin = portrait && victory && !canRebuy;
    const actionY = recovery ? 625 : compactWin ? 811 : lay.action;
    const secondaryY = recovery ? 730 : compactWin ? 930 : lay.secondary;
    const tile = ensureBiomeTile(scene, chapter.id, 0, chapter.zoneColors[0]);
    scene.add.tileSprite(cx, height / 2, width, height, tile).setTileScale(3).setDepth(0);
    scene.add.image(width * 0.12, height * 0.3, 'px-village').setScale(portrait ? 2 : 2.25);
    scene.add.image(width * 0.87, height * 0.31, 'px-castle').setScale(portrait ? 2 : 2.25);
    scene.add.rectangle(cx, height / 2, width, height, 0x13092b, 0.46);
    if (!portrait) drawRpgPanel(scene, cx, lay.panelY, lay.panelWidth, lay.panelHeight, { fill: 0x160d2e, border: accent });
    else {
      drawRpgPanel(scene, cx, recovery ? 589 : lay.panelY - (compactWin ? 18 : 0),
        lay.panelWidth, recovery ? 430 : lay.panelHeight - (compactWin ? 36 : 0), { fill: 0x160d2e, border: accent });
      scene.add.rectangle(cx, 114, width, 226, 0x13092b, 0.89);
    }

    const text = (x: number, y: number, value: string, size: number, color = '#e2e8f0', wrap = lay.panelWidth - 50) =>
      scene.add.text(x, y, value, {
        fontFamily: kit.theme.font, fontSize: size, color, fontStyle: 'bold',
        align: 'center', wordWrap: { width: wrap },
      }).setOrigin(0.5);
    const world = (number: number) => {
      const info = getChapterForLoop(number);
      return formatChapterTitle(kit.t(`chapter.${info.chapter.id}`), info.isTrueMode, kit.t('chapter.truePrefix'));
    };
    text(cx, lay.stage, rush ? kit.t('bossRush.btn') : `${kit.t('loopLabel')} ${loop}  /  ${world(loop)}`, 24, '#c4b5fd');
    text(cx, lay.title, kit.t(rush ? 'bossRush.resultsTitle' : victory ? 'victory' : summary?.reason === 'defeated' ? 'defeated' : 'timeUp'), 48,
      victory || rush ? '#fde68a' : '#fecdd3');

    const heroX = portrait ? 148 : 162;
    const bossX = width - heroX;
    const spriteY = portrait ? 290 : 432;
    const appearance = data && resolveHeroAppearance(data.meta);
    const heroTexture = summary?.heroTexture ?? (appearance && data
      ? ensureHeroAppearance(scene, appearance.weaponLook, appearance.armorLook, appearance.shieldLook, activeHeroCharacter(data.meta))[0]
      : 'px-hero-0');
    for (const x of [heroX, bossX]) {
      scene.add.ellipse(x, spriteY + 84, 136, 32, 0x0a061a, 0.62);
    }
    scene.add.image(heroX, spriteY, heroTexture).setScale(portrait ? 2 : 3).setAngle(victory ? 0 : -18);
    scene.add.image(bossX, spriteY, `px-${chapter.bossKind}-0`).setScale(portrait ? 1.55 : 2.1).setFlipX(true).setAngle(victory ? 18 : 0).setAlpha(victory ? 0.82 : 1);

    if (victory && summary?.medal) {
      scene.add.circle(cx, lay.medal, 71, 0x3b2350, 0.97).setStrokeStyle(5, accent);
      text(cx, lay.medal - 3, summary.medal, 108, '#fef08a');
      crystalLine = text(cx, lay.stats, conversion(), 29, '#a5f3fc');
    } else {
      const defeated = Math.round(100 * (1 - (summary?.bossHpRatio ?? 1)));
      text(cx, lay.medal, rush ? String(summary?.bossRushSlain ?? 0) : `${defeated}%`, 82, '#fecdd3');
      text(cx, portrait ? lay.medal + 66 : lay.medal + 55, kit.t(rush ? 'bossRush.statSlain' : 'results.bossDamage'), 22);
      text(cx, recovery ? 440 : lay.stats, rush ? `${kit.t('bossRush.statBest')} ${summary?.bossRushBestSlain ?? 0}`
        : kit.t(summary?.defeatTip ?? 'results.tryHunt'), 24, '#a5f3fc');
    }

    if (!rush && data) {
      text(cx, lay.total + (victory ? 0 : 13),
        `+${summary?.crystalsEarned ?? 0} ${kit.t('crystals')}   /   ${data.meta.crystals} ${kit.t('results.total')}`, 23);
    }

    if (victory) {
      const route = Array.from({ length: 4 }, (_, index) => Math.min(loop, 47) + index);
      const newStage = data && data.meta.maxUnlockedLoop > data.previous.maxUnlockedLoop ? loop + 1 : undefined;
      const next = finale ? kit.t('bossRush.btn') : world(loop + 1);
      route.forEach((number, index) => {
        const x = cx + (index - 1.5) * 150;
        const fresh = number === newStage;
        const active = number === loop || fresh;
        const badge = scene.add.rectangle(x, lay.route, 141, 90, fresh ? 0x175a52 : 0x281c46)
          .setStrokeStyle(fresh ? 3 : 2, fresh ? 0x5eead4 : active ? accent : 0x574973);
        if (fresh) scene.tweens.add({ targets: badge, alpha: { from: 0.55, to: 1 }, duration: 600 });
        text(x, lay.route - 25, `${kit.t('loopLabel')} ${number}`, 22, active ? '#fef9c3' : '#c4b5fd');
        const short = kit.t(`chapter.${getChapterForLoop(number).chapter.id}`);
        text(x, lay.route + 13, short, 22, '#e2e8f0', 137);
      });
      if (data) {
        const { meta, previous } = data;
        const gear = [WEAPON_CATALOG, ARMOR_CATALOG, SHIELD_CATALOG].flatMap((catalog, index) =>
          catalog.filter((entry) => entry.unlockLoop > previous.maxUnlockedLoop && entry.unlockLoop <= meta.maxUnlockedLoop)
            .map(({ id }) => kit.t(`${['weapon', 'armor', 'shield'][index]}.${id}`)));
        const talent = UPGRADES.find((spec) => {
          const price = upgradeCost(spec, meta.ranks[spec.id]);
          return meta.ranks[spec.id] < spec.maxRank && meta.crystals >= price && previous.crystals < price;
        });
        const cards = [
          ...(gear.length ? [{ label: kit.t('results.newGear'), detail: gear[0], icon: 'px-icon-sword' }] : []),
          ...(talent ? [{ label: kit.t('results.campTalent'), detail: kit.t(`upg.${talent.id}.name`), icon: 'px-crystal' }] : []),
        ];
        if (cards.length === 0) {
          const detail = finale ? kit.t('stages.bossRushUnlocked') : loop === HARD_MODE_LOOP - 1
            ? kit.t('stages.hardModeUnlocked') : summary?.skinsUnlocked.length
              ? `${kit.t('skinUnlocked')} ${summary.skinsUnlocked.join(' / ')}` : next;
          text(cx, lay.news, detail, 22, '#c4b5fd');
        }
        cards.forEach(({ label, detail, icon }, index) => {
          const x = cx + (index - (cards.length - 1) / 2) * 303;
          scene.add.rectangle(x, lay.news, 290, 72, 0x332358).setStrokeStyle(2, 0xa78bfa);
          scene.add.image(x - 111, lay.news, scene.textures.exists(icon) ? icon : 'px-crystal');
          text(x + 20, lay.news - 17, label, 22, '#ddd6fe', 232);
          text(x + 20, lay.news + 13, detail, 22, '#fef9c3', 232);
        });
      }
    }

    if (canRebuy) {
      const label = () => `${data?.meta.autoRebuyBoosts ? '✓' : '□'}  ${kit.t('results.autoRebuy')}`;
      const toggle = addButton(scene, portrait ? cx : heroX, recovery ? 543 : lay.toggle, label(), {
        width: portrait ? 370 : 276, height: portrait ? 82 : 56, fontSize: 23, fill: 0x31265b,
        onClick: () => {
          if (!data || busy) return;
          const meta = toggleAutoRebuyBoosts(data.meta);
          data.meta = meta;
          ready = ready.then(async () => {
            await kit.save.setJSON(META_SAVE_KEY, meta);
            return meta;
          });
          render();
        },
      });
      fitLabel(toggle, portrait ? 370 : 276);
      toggle.setDepth(1);
    }

    addRpgButton(scene, cx, actionY, kit.t(finale ? 'bossRush.btn' : rush ? 'bossRush.again' : victory ? 'results.next' : 'results.retry'), {
      width: portrait ? 498 : 392, height: portrait ? 96 : touch ? 84 : 72, fill: victory ? 0x187345 : 0x4f37a2,
      border: accent, fontSize: 30, onClick: () => void navigate(),
    });
    links.forEach(([label, destination], index) => {
      fitLabel(addButton(scene, cx + (index - (links.length - 1) / 2) * 189, secondaryY, kit.t(label), {
        width: 172, height: portrait ? 86 : 52, fill: 0x31265b, fontSize: 22, onClick: () => void navigate(destination),
      }), 172);
    });
    layer = scene.children.list.filter((object) => !before.has(object));
  }

  render();
  const onKey = (event: KeyboardEvent) => {
    if (!event.repeat && ['KeyR', 'Enter', 'Space'].includes(event.code)) {
      event.preventDefault();
      void navigate();
    }
  };
  scene.scale.on('resize', render);
  window.addEventListener('keydown', onKey, true);
  scene.events.once('shutdown', () => {
    alive = false;
    scene.scale.off('resize', render);
    window.removeEventListener('keydown', onKey, true);
  });
}
