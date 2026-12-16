import Phaser from 'phaser';
import { addButton, getKit, markButtonTap, type TitleExtrasContext } from '@gf/game-kit';
import manifest from '../game.json';
import { FEATURES } from './balance.ts';
import { BOOST_CATALOG, type BoostId } from './boosts.ts';
import { CHAPTERS, EPISODES_PER_CHAPTER, formatChapterTitle, getChapterForLoop } from './chapters.ts';
import { ARMOR_CATALOG, SHIELD_CATALOG, WEAPON_CATALOG } from './gear.ts';
import {
  defaultMeta,
  isBoostsUnlocked,
  isBossRushUnlocked,
  markGoddessIntroSeen,
  MAX_ADVENTURE_LOOP,
  resolveHeroAppearance,
  sanitizeMeta,
  selectHeroCharacter,
  selectStageLoop,
  shouldShowGoddessUnlockPopup,
  togglePreRunBoost,
  type MetaSave,
} from './meta.ts';
import { isTouchMobileViewport } from './mobile.ts';
import { ensureHeroAppearance } from './pixelArt.ts';
import { META_SAVE_KEY, RUN_MODE_KEY } from './PlayScene.ts';
import { addRpgButton, drawRpgPanel } from './rpgUi.ts';

export const TITLE_META_EVENT = 'chrono:titleMetaChanged';

function isLocalDebugEnv(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.search.includes('clean=1')) return false;
  const host = window.location.hostname;
  return import.meta.env.DEV || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

/** Title-screen Quick Stage Selector (with scrollable Dropdown + live Boss/biome preview) and Pre-Run Boost pills. */
export function heroTitleExtras(scene: Phaser.Scene, ctx: TitleExtrasContext): void {
  const kit = getKit(scene);
  const { width, height } = ctx;
  const cx = width / 2;
  const portrait = !ctx.landscape;
  const touch = portrait || isTouchMobileViewport();
  const font = kit.theme.font;
  let selectedMode: 'normal' | 'bossRush' = scene.game.registry.get(RUN_MODE_KEY) === 'bossRush' ? 'bossRush' : 'normal';

  let meta: MetaSave = defaultMeta();
  let layer: Phaser.GameObjects.GameObject[] = [];
  let dropdownLayer: Phaser.GameObjects.GameObject[] = [];
  let goddessModalLayer: Phaser.GameObjects.GameObject[] = [];
  let devModalLayer: Phaser.GameObjects.GameObject[] = [];
  let dropdownOpen = false;
  let scrollY = 0;
  let saving: Promise<void> = Promise.resolve();
  let alive = true;

  const cleanupDropdownListeners: Array<() => void> = [];
  const clearDropdown = (): void => {
    for (const fn of cleanupDropdownListeners) fn();
    cleanupDropdownListeners.length = 0;
    for (const o of dropdownLayer) o.destroy();
    dropdownLayer = [];
    dropdownOpen = false;
  };
  const clearGoddessModal = (): void => {
    for (const o of goddessModalLayer) o.destroy();
    goddessModalLayer = [];
  };
  const clearDevModal = (): void => {
    for (const o of devModalLayer) o.destroy();
    devModalLayer = [];
  };

  scene.events.once('shutdown', () => {
    alive = false;
    clearDropdown();
    clearGoddessModal();
    clearDevModal();
  });

  const persist = (next: MetaSave): void => {
    meta = next;
    scene.events.emit(TITLE_META_EVENT, meta);
    saving = saving.then(() => kit.save.setJSON(META_SAVE_KEY, meta));
    render();
  };

  const openDropdown = (): void => {
    clearDropdown();
    dropdownOpen = true;

    const totalStages = Math.min(MAX_ADVENTURE_LOOP, Math.max(CHAPTERS.length * EPISODES_PER_CHAPTER, meta.maxUnlockedLoop));
    const panelW = touch ? 620 : 460;
    const panelH = portrait ? 654 : touch ? 522 : 340;
    const px = cx;
    const py = height * 0.48;
    const headerH = touch ? 100 : 48;
    const listTop = py - panelH / 2 + headerH;
    const listH = panelH - headerH - 12;
    const rowH = touch ? 90 : 44;
    const contentH = totalStages * rowH;
    const maxScroll = Math.max(0, contentH - listH);

    // Center current selected stage in view
    scrollY = Phaser.Math.Clamp((meta.loop - 1) * rowH - listH / 2 + rowH / 2, 0, maxScroll);

    const addD = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      dropdownLayer.push(o);
      return o;
    };

    // Click-outside backdrop closes dropdown safely without starting the game
    const backdrop = addD(
      scene.add
        .rectangle(cx, height / 2, width, height, 0x09050f, 0.55)
        .setDepth(40)
        .setInteractive({ useHandCursor: false }),
    );
    backdrop.on('pointerdown', () => {
      markButtonTap(scene);
      kit.audio.sfx('click');
      clearDropdown();
      render();
    });

    // Panel frame (absorbs clicks inside panel)
    const panel = addD(
      scene.add
        .rectangle(px, py, panelW, panelH, 0x13092b, 0.98)
        .setStrokeStyle(3, 0xfacc15)
        .setDepth(41)
        .setInteractive(),
    );
    panel.on('pointerdown', () => markButtonTap(scene));

    addD(
      scene.add
        .text(px - panelW / 2 + 20, py - panelH / 2 + headerH / 2, kit.t('stages.title').split('（')[0].split('(')[0].trim(), {
          fontFamily: font,
          fontSize: touch ? 24 : 18,
          fontStyle: 'bold',
          color: '#facc15',
        })
        .setOrigin(0, 0.5)
        .setDepth(42),
    );

    const closeBtn = addD(
      addButton(scene, px + panelW / 2 - (touch ? 54 : 28), py - panelH / 2 + headerH / 2, '✕', {
        width: touch ? 84 : 34,
        height: touch ? 84 : 30,
        fill: 0x475569,
        fontSize: touch ? 24 : 16,
        onClick: () => {
          kit.audio.sfx('click');
          clearDropdown();
          render();
        },
      }).setDepth(44),
    );
    void closeBtn;

    // Scrollable container + geometry mask
    const listContainer = addD(scene.add.container(px, listTop - scrollY).setDepth(43));
    const maskGfx = addD(scene.add.graphics().setVisible(false));
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(px - panelW / 2 + 10, listTop, panelW - 20, listH);
    listContainer.setMask(maskGfx.createGeometryMask());

    // Scrollbar thumb
    const scrollTrackX = px + panelW / 2 - 12;
    const thumbH = Math.max(28, (listH / Math.max(listH, contentH)) * listH);
    const thumb = addD(
      scene.add.rectangle(scrollTrackX, listTop + thumbH / 2, 6, thumbH, 0xfacc15, maxScroll > 0 ? 0.7 : 0).setDepth(44),
    );

    const applyScroll = (nextY: number): void => {
      scrollY = Phaser.Math.Clamp(nextY, 0, maxScroll);
      listContainer.y = listTop - scrollY;
      if (maxScroll > 0) {
        const frac = scrollY / maxScroll;
        thumb.y = listTop + thumbH / 2 + frac * (listH - thumbH);
      }
    };
    applyScroll(scrollY);

    let dragStartY: number | null = null;
    let dragStartScroll = 0;
    let dragged = false;

    for (let loopNum = 1; loopNum <= totalStages; loopNum++) {
      const y = (loopNum - 1) * rowH + rowH / 2;
      const unlocked = loopNum <= meta.maxUnlockedLoop;
      const selected = loopNum === meta.loop;
      const info = getChapterForLoop(loopNum);
      const rec = meta.stageRecords[String(loopNum)];
      const isS = rec?.medal === 'S';

      const bgColor = selected ? 0x4c1d95 : isS ? 0x2a2414 : unlocked ? 0x1e163b : 0x110c21;
      const strokeColor = selected ? 0xfacc15 : isS ? 0xeab308 : 0x334155;
      const rowBg = scene.add
        .rectangle(0, y, panelW - 36, rowH - 6, bgColor, unlocked ? 0.96 : 0.6)
        .setStrokeStyle(selected || isS ? 2 : 1, strokeColor);

      const titleTxt = scene.add
        .text(
          -panelW / 2 + 30,
          y,
          `${formatChapterTitle(kit.t(`chapter.${info.chapter.id}`), info.isTrueMode, kit.t('chapter.truePrefix'))} ${info.roman}`,
          {
            fontFamily: font,
            fontSize: touch ? 22 : 16,
            fontStyle: 'bold',
            wordWrap: { width: touch ? 420 : 305 },
            color: unlocked ? (isS ? '#fef08a' : '#ffffff') : '#64748b',
          },
        )
        .setOrigin(0, 0.5);

      const rightLabel = !unlocked
        ? ''
        : rec
          ? `★ ${rec.medal}  ${rec.bestTimeLeft.toFixed(1)}s`
          : 'OPEN';
      const rightColor = !unlocked
        ? '#64748b'
        : rec?.medal === 'S'
          ? '#facc15'
          : rec?.medal === 'A'
            ? '#38bdf8'
            : rec?.medal === 'B'
              ? '#e2e8f0'
              : '#94a3b8';

      const rightTxt = scene.add
        .text(panelW / 2 - 34, y, rightLabel, {
          fontFamily: font,
          fontSize: touch ? 22 : 16,
          fontStyle: 'bold',
          color: rightColor,
        })
        .setOrigin(1, 0.5);

      rowBg.setInteractive({ useHandCursor: unlocked });
      rowBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (p.y < listTop || p.y > listTop + listH) return;
        markButtonTap(scene);
        dragStartY = p.y;
        dragStartScroll = scrollY;
        dragged = false;
      });
      rowBg.on('pointerup', (p: Phaser.Input.Pointer) => {
        if (dragged || p.y < listTop || p.y > listTop + listH) return;
        markButtonTap(scene);
        if (!unlocked) {
          kit.audio.sfx('click');
          return;
        }
        const next = selectStageLoop(meta, loopNum);
        clearDropdown();
        if (next) {
          kit.audio.sfx('medal');
          persist(next);
        } else {
          kit.audio.sfx('click');
          render();
        }
      });

      listContainer.add([rowBg, titleTxt, rightTxt]);
    }

    const onWheel = (_p: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number): void => {
      if (!dropdownOpen) return;
      applyScroll(scrollY + dy * 0.55);
    };
    const onMove = (p: Phaser.Input.Pointer): void => {
      if (dragStartY === null || !p.isDown) return;
      const delta = dragStartY - p.y;
      if (Math.abs(delta) > 6) dragged = true;
      applyScroll(dragStartScroll + delta);
    };
    const onUp = (): void => {
      dragStartY = null;
    };
    scene.input.on('wheel', onWheel);
    scene.input.on('pointermove', onMove);
    scene.input.on('pointerup', onUp);
    cleanupDropdownListeners.push(() => {
      scene.input.off('wheel', onWheel);
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
    });
  };

  const render = (): void => {
    for (const o of layer) o.destroy();
    layer = [];
    if (!alive) return;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      layer.push(o);
      return o;
    };

    // Subtle version badge in bottom-left corner so players can always confirm the latest deployed build
    add(
      scene.add
        .text(18, height - 16, `v${manifest.version}`, {
          fontFamily: font,
          fontSize: touch ? 22 : 14,
          fontStyle: 'bold',
          color: '#94a3b8',
          stroke: '#09050f',
          strokeThickness: 3,
        })
        .setOrigin(0, 1)
        .setDepth(21)
        .setAlpha(0.85),
    );

    // Local-only DEV test helper button (never shown on production hosts)
    if (isLocalDebugEnv()) {
      add(
        addButton(scene, width - 64, height - 28, 'DEV', {
          width: 96,
          height: 34,
          fill: 0x334155,
          textColor: 0xfef08a,
          fontSize: 14,
          onClick: () => {
            kit.audio.sfx('click');
            clearDropdown();
            openDevModal();
          },
        }).setDepth(22),
      );
    }

    // Top-left RPG Crystal balance badge (shown once player has crystals or cleared a stage)
    if (meta.crystals > 0 || meta.maxUnlockedLoop > 1) {
      add(drawRpgPanel(scene, 108, 44, 156, 48, { fill: 0x13092b, border: 0x38bdf8, rivets: false, depth: 20 }));
      add(scene.add.image(56, 44, 'px-crystal').setScale(0.75).setDepth(21));
      add(
        scene.add
          .text(78, 44, `${meta.crystals}`, {
            fontFamily: font,
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#38bdf8',
            stroke: '#09050f',
            strokeThickness: 4,
          })
          .setOrigin(0, 0.5)
          .setDepth(21),
      );
    }

    const bossRushOpen = isBossRushUnlocked(meta);
    if (!bossRushOpen && selectedMode === 'bossRush') selectedMode = 'normal';
    scene.game.registry.set(RUN_MODE_KEY, selectedMode);

    // Dominant primary PLAY RPG button (unmistakable CTA!) + clean secondary CAMP button
    const playY = height * 0.44;
    const playBtn = add(
      addRpgButton(scene, cx, playY - (touch && !portrait ? 6 : 0), kit.t('playBtn'), {
        width: 310,
        height: touch ? 84 : 74,
        fill: 0x16a34a,
        border: 0xfacc15,
        textColor: '#fef9c3',
        fontSize: 34,
        iconKey: 'px-icon-play',
        iconScale: 1.05,
        depth: 24,
        onClick: () => {
          kit.audio.sfx('medal');
          scene.game.registry.set(RUN_MODE_KEY, selectedMode);
          kit.start();
        },
      }),
    );
    scene.tweens.add({ targets: playBtn, scale: 1.035, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const campY = playY + (ctx.landscape ? 84 : 108);
    const campLabel = meta.crystals >= 16 ? `${kit.t('camp')}  (${meta.crystals})` : kit.t('camp');
    add(
      addRpgButton(scene, cx, campY, campLabel, {
        width: 236,
        height: touch ? 84 : 50,
        fill: meta.crystals >= 16 ? 0xd97706 : 0x312e81,
        border: meta.crystals >= 16 ? 0xfef08a : 0x6366f1,
        textColor: '#ffffff',
        fontSize: touch ? 26 : 20,
        iconKey: 'px-icon-sword',
        iconScale: 0.72,
        depth: 23,
        onClick: () => {
          kit.audio.sfx('click');
          kit.goTo('Camp');
        },
      }),
    );

    // Central Mission / Mode Bar below CAMP (hidden on fresh Loop 1 saves for zero first-boot clutter!)
    const stageY = campY + (touch ? 100 : 66);
    if (selectedMode === 'bossRush' && bossRushOpen) {
      // Switch back to Adventure Stages
      add(
        addButton(scene, cx - 224, stageY, `${kit.t('bossRush.adventureTab')}`, {
          width: 142,
          height: touch ? 88 : 46,
          fill: 0x312e81,
          textColor: 0xe2e8f0,
          strokeThickness: 3,
          fontSize: touch ? 22 : 15,
          onClick: () => {
            kit.audio.sfx('click');
            selectedMode = 'normal';
            scene.game.registry.set(RUN_MODE_KEY, 'normal');
            render();
          },
        }).setDepth(22),
      );
      // Active Boss Rush mission banner (clicking it or clicking anywhere starts Boss Rush!)
      const bestPart = meta.bossRushBestSlain > 0 ? `  •  ★ ${meta.bossRushBestSlain}` : '';
      add(
        addButton(scene, cx + 38, stageY, `${kit.t('bossRush.btn')}${bestPart}`, {
          width: 356,
          height: touch ? 88 : 48,
          fill: 0x991b1b,
          textColor: 0xfef08a,
          strokeThickness: 3,
          fontSize: touch ? 22 : 18,
          onClick: () => {
            kit.audio.sfx('medal');
            scene.game.registry.set(RUN_MODE_KEY, 'bossRush');
            kit.start();
          },
        }).setDepth(22),
      );
    } else if (FEATURES.chapterSelect && meta.maxUnlockedLoop > 1) {
      const info = getChapterForLoop(meta.loop);
      const rec = meta.stageRecords[String(meta.loop)];
      const medalPart = rec ? `  •  ★${rec.medal} ${rec.bestTimeLeft.toFixed(1)}s` : '';
      const stageTitle = formatChapterTitle(kit.t(`chapter.${info.chapter.id}`), info.isTrueMode, kit.t('chapter.truePrefix'));
      const stageLabel = touch
        ? `${kit.t(`chapter.${info.chapter.id}`)} ${info.roman}
${kit.t('loopLabel')} ${meta.loop} ${dropdownOpen ? '▴' : '▾'}`
        : `${stageTitle} ${info.roman}${medalPart}  ${dropdownOpen ? '▴' : '▾'}`;

      const pillX = bossRushOpen ? cx - 64 : cx;
      const pillW = bossRushOpen ? touch ? 252 : 318 : 376;
      const arrowOffset = bossRushOpen ? touch ? 178 : 188 : touch ? 238 : 222;
      const arrowW = touch ? 84 : bossRushOpen ? 44 : 52;

      add(
        addButton(scene, pillX, stageY, stageLabel, {
          width: pillW,
          height: touch ? 88 : 48,
          fill: 0x1e163b,
          textColor: 0xfef08a,
          strokeThickness: 3,
          fontSize: touch ? 22 : bossRushOpen ? 15 : 17,
          onClick: () => {
            kit.audio.sfx('click');
            if (dropdownOpen) {
              clearDropdown();
              render();
            } else {
              openDropdown();
              render();
            }
          },
        }).setDepth(22),
      );

      const canPrev = meta.loop > 1;
      const canNext = meta.loop < meta.maxUnlockedLoop;
      add(
        addButton(scene, pillX - arrowOffset, stageY, '◀', {
          width: arrowW,
          height: touch ? 88 : 46,
          fill: canPrev ? 0x312e81 : 0x1e293b,
          fontSize: touch ? 22 : 20,
          onClick: () => {
            clearDropdown();
            const next = selectStageLoop(meta, meta.loop - 1);
            if (!next) {
              kit.audio.sfx('click');
              return;
            }
            kit.audio.sfx('medal');
            persist(next);
          },
        }).setDepth(22),
      );
      add(
        addButton(scene, pillX + arrowOffset, stageY, '▶', {
          width: arrowW,
          height: touch ? 88 : 46,
          fill: canNext ? 0x312e81 : 0x1e293b,
          fontSize: touch ? 22 : 20,
          onClick: () => {
            clearDropdown();
            const next = selectStageLoop(meta, meta.loop + 1);
            if (!next) {
              kit.audio.sfx('click');
              return;
            }
            kit.audio.sfx('medal');
            persist(next);
          },
        }).setDepth(22),
      );

      if (bossRushOpen) {
        add(
          addButton(scene, cx + (portrait ? 254 : 236), stageY, `${kit.t('bossRush.btn')}`, {
            width: portrait ? 164 : 152,
            height: touch ? 88 : 46,
            fill: 0x7f1d1d,
            textColor: 0xfef08a,
            strokeThickness: 3,
            fontSize: touch ? 22 : 15,
            onClick: () => {
              clearDropdown();
              kit.audio.sfx('medal');
              selectedMode = 'bossRush';
              scene.game.registry.set(RUN_MODE_KEY, 'bossRush');
              render();
            },
          }).setDepth(22),
        );
      }
    }

    // 4 Quick Pre-Run Boost cards right below Stage Selector (Adventure Hard Mode 26+; Pure Build banner in Boss Rush)
    if (FEATURES.preRunBoosts) {
      const boostY = stageY + (touch ? 100 : 62);
      if (selectedMode === 'bossRush' && bossRushOpen) {
        add(
          scene.add
            .rectangle(cx, boostY, touch ? 660 : 540, touch ? 82 : 44, 0x13092b, 0.88)
            .setStrokeStyle(2, 0xf43f5e)
            .setDepth(21),
        );
        add(
          scene.add
            .text(cx, boostY, kit.t('bossRush.pureArenaBanner'), {
              fontFamily: font,
              fontSize: touch ? 22 : 14,
              align: 'center',
              wordWrap: { width: 610 },
              fontStyle: 'bold',
              color: '#fef08a',
            })
            .setOrigin(0.5)
            .setDepth(22),
        );
      } else if (!isBoostsUnlocked(meta)) {
        // Only hint Hard Mode once player is close (Stage 20+); never clutter fresh Stage 1 boot!
        if (meta.maxUnlockedLoop >= 20) {
          add(drawRpgPanel(scene, cx, boostY, touch ? 660 : 540, touch ? 82 : 40, { fill: 0x13092b, border: 0x475569, rivets: false, depth: 21 }));
          add(
            scene.add
              .text(cx, boostY, kit.t('stages.boostsLocked'), {
                fontFamily: font,
                fontSize: touch ? 22 : 14,
                align: 'center',
                wordWrap: { width: 610 },
                fontStyle: 'bold',
                color: '#fef08a',
              })
              .setOrigin(0.5)
              .setDepth(22),
          );
        }
      } else {
        const cardW = portrait ? 274 : touch ? 176 : 148;
        const cardH = touch ? 88 : 56;
        const gap = 12;
        const columns = portrait ? 2 : BOOST_CATALOG.length;
        const totalW = columns * cardW + (columns - 1) * gap;
        const startX = cx - totalW / 2 + cardW / 2;

        BOOST_CATALOG.forEach((b, i) => {
          const bx = startX + (i % columns) * (cardW + gap);
          const by = boostY + Math.floor(i / columns) * (cardH + gap);
          const armed = meta.activeBoosts.includes(b.id);
          const affordable = !armed && meta.crystals >= b.cost;
          const shortEff = kit.t(`boost.${b.id}.short`);

          // Sleek dark-cosmic RPG blessing card matching the top-left Crystal badge & Stage Selector
          const fillHex = armed ? 0x0f2e22 : 0x13092b;
          const borderHex = armed ? 0x22c55e : affordable ? b.color : 0x334155;
          const cardBg = add(
            scene.add
              .rectangle(bx, by, cardW, cardH, fillHex, armed ? 0.96 : 0.9)
              .setStrokeStyle(armed ? 2.5 : 2, borderHex)
              .setDepth(22)
              .setInteractive({ useHandCursor: armed || affordable }),
          );
          // Colored top accent bar
          add(
            scene.add
              .rectangle(bx, by - cardH / 2 + 3, cardW - 6, 4, armed ? 0x22c55e : b.color, armed || affordable ? 0.95 : 0.35)
              .setDepth(23),
          );
          // Top line: icon + short effect
          add(
            scene.add
              .text(bx, by - (touch ? 17 : 8), shortEff, {
                fontFamily: font,
                fontSize: touch ? 23 : 14,
                fontStyle: 'bold',
                color: armed ? '#bbf7d0' : affordable ? '#ffffff' : '#64748b',
                stroke: '#09050f',
                strokeThickness: 3,
              })
              .setOrigin(0.5)
              .setDepth(23),
          );

          // Bottom line: armed status OR pixel crystal sprite (matching top-left badge!) + cost
          if (armed) {
            add(
              scene.add
                .text(bx, by + (touch ? 17 : 13), `✓ ${kit.t('stages.armed')}`, {
                  fontFamily: font,
                  fontSize: touch ? 23 : 12,
                  fontStyle: 'bold',
                  color: '#4ade80',
                })
                .setOrigin(0.5)
                .setDepth(23),
            );
          } else {
            add(
              scene.add
                .image(bx - 16, by + (touch ? 17 : 13), 'px-crystal')
                .setScale(0.45)
                .setAlpha(affordable ? 1 : 0.4)
                .setDepth(23),
            );
            add(
              scene.add
                .text(bx - 4, by + (touch ? 17 : 13), `${b.cost}`, {
                  fontFamily: font,
                  fontSize: touch ? 23 : 14,
                  fontStyle: 'bold',
                  color: affordable ? '#38bdf8' : '#64748b',
                  stroke: '#09050f',
                  strokeThickness: 3,
                })
                .setOrigin(0, 0.5)
                .setDepth(23),
            );
          }

          cardBg.on('pointerover', () => {
            if (armed || affordable) cardBg.setFillStyle(armed ? 0x14532d : 0x1e163b, 0.98);
          });
          cardBg.on('pointerout', () => {
            cardBg.setFillStyle(fillHex, armed ? 0.96 : 0.9);
          });
          cardBg.on('pointerdown', () => markButtonTap(scene));
          cardBg.on('pointerup', () => {
            markButtonTap(scene);
            const next = togglePreRunBoost(meta, b.id as BoostId);
            if (!next) {
              kit.audio.sfx('click');
              return;
            }
            kit.audio.sfx(armed ? 'click' : 'medal');
            persist(next);
          });
        });
      }
    }
  };

  const openGoddessUnlockModal = (): void => {
    clearGoddessModal();
    if (!alive) return;
    const addM = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      goddessModalLayer.push(o);
      return o;
    };

    const backdrop = addM(
      scene.add
        .rectangle(cx, height / 2, width, height, 0x09050f, 0.78)
        .setDepth(50)
        .setInteractive(),
    );
    backdrop.on('pointerdown', () => markButtonTap(scene));

    const panelW = touch ? 650 : 580;
    const panelH = touch ? 498 : 400;
    const py = height / 2;
    const panel = addM(
      scene.add
        .rectangle(cx, py, panelW, panelH, 0x160d2e, 0.98)
        .setStrokeStyle(4, 0xfacc15)
        .setDepth(51)
        .setInteractive(),
    );
    panel.on('pointerdown', () => markButtonTap(scene));

    addM(
      scene.add
        .text(cx, py - (touch ? 194 : 158), kit.t('goddessPopup.title'), {
          fontFamily: font,
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#facc15',
          stroke: '#09050f',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(52),
    );

    const { weaponLook, armorLook, shieldLook } = resolveHeroAppearance(meta);
    const [g0] = ensureHeroAppearance(scene, weaponLook, armorLook, shieldLook, 'goddess');
    addM(scene.add.circle(cx, py - 87, 54, 0xc084fc, 0.22).setDepth(51));
    const gSprite = addM(scene.add.image(cx, py - 90, g0).setScale(touch ? 1.85 : 1.55).setDepth(52));
    scene.tweens.add({ targets: gSprite, y: gSprite.y - 8, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    addM(
      scene.add
        .text(cx, py + 24, kit.t('goddessPopup.body'), {
          fontFamily: font,
          fontSize: touch ? 24 : 17,
          fontStyle: 'bold',
          color: '#fef08a',
          align: 'center',
          wordWrap: { width: panelW - 56 },
          lineSpacing: 6,
        })
        .setOrigin(0.5)
        .setDepth(52),
    );

    addM(
      scene.add
        .text(cx, py + (touch ? 96 : 76), kit.t('goddessPopup.trait'), {
          fontFamily: font,
          fontSize: touch ? 23 : 15,
          fontStyle: 'bold',
          color: '#7dd3fc',
          align: 'center',
          wordWrap: { width: panelW - 56 },
        })
        .setOrigin(0.5)
        .setDepth(52),
    );

    addM(
      addButton(scene, cx - (touch ? 151 : 126), py + (touch ? 174 : 136), kit.t('goddessPopup.useNow'), {
        width: touch ? 282 : 228,
        height: touch ? 84 : 50,
        fill: 0x9333ea,
        fontSize: touch ? 22 : 18,
        onClick: () => {
          kit.audio.sfx('medal');
          const seen = markGoddessIntroSeen(meta);
          const switched = selectHeroCharacter(seen, 'goddess') ?? seen;
          clearGoddessModal();
          persist(switched);
        },
      }).setDepth(53),
    );

    addM(
      addButton(scene, cx + (touch ? 151 : 126), py + (touch ? 174 : 136), kit.t('goddessPopup.later'), {
        width: touch ? 282 : 228,
        height: touch ? 84 : 50,
        fill: 0x334155,
        fontSize: touch ? 22 : 18,
        onClick: () => {
          kit.audio.sfx('click');
          clearGoddessModal();
          persist(markGoddessIntroSeen(meta));
        },
      }).setDepth(53),
    );
  };

  const openDevModal = (): void => {
    clearDevModal();
    if (!alive) return;
    const addV = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      devModalLayer.push(o);
      return o;
    };

    const backdrop = addV(
      scene.add
        .rectangle(cx, height / 2, width, height, 0x09050f, 0.72)
        .setDepth(55)
        .setInteractive(),
    );
    backdrop.on('pointerdown', () => {
      markButtonTap(scene);
      kit.audio.sfx('click');
      clearDevModal();
    });

    const panelW = 580;
    const panelH = 380;
    const py = height / 2;
    const panel = addV(
      scene.add
        .rectangle(cx, py, panelW, panelH, 0x13092b, 0.98)
        .setStrokeStyle(3, 0x38bdf8)
        .setDepth(56)
        .setInteractive(),
    );
    panel.on('pointerdown', () => markButtonTap(scene));

    addV(
      scene.add
        .text(cx - panelW / 2 + 22, py - panelH / 2 + 28, 'LOCAL DEV TOOLS (localhost only)', {
          fontFamily: font,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#38bdf8',
        })
        .setOrigin(0, 0.5)
        .setDepth(57),
    );

    addV(
      addButton(scene, cx + panelW / 2 - 28, py - panelH / 2 + 28, '✕', {
        width: 34,
        height: 30,
        fill: 0x475569,
        fontSize: 16,
        onClick: () => {
          kit.audio.sfx('click');
          clearDevModal();
        },
      }).setDepth(58),
    );

    const statusTxt = addV(
      scene.add
        .text(cx, py - 118, `Stage ${meta.loop} (Max ${meta.maxUnlockedLoop})  •  ${meta.crystals}`, {
          fontFamily: font,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#fef08a',
        })
        .setOrigin(0.5)
        .setDepth(57),
    );

    const applyDev = (next: MetaSave, closeAfter = false): void => {
      kit.audio.sfx('medal');
      persist(next);
      if (closeAfter) {
        clearDevModal();
      } else if (statusTxt.active) {
        statusTxt.setText(`Stage ${next.loop} (Max ${next.maxUnlockedLoop})  •  ${next.crystals}`);
      }
    };

    const jumpTo = (targetLoop: number): void => {
      const clamped = Math.max(1, Math.min(MAX_ADVENTURE_LOOP, Math.floor(targetLoop)));
      applyDev({
        ...meta,
        loop: clamped,
        maxUnlockedLoop: Math.max(meta.maxUnlockedLoop, clamped),
      });
    };

    // Row 1: Crystals, Unlock All, Unlock All Skins & Goddess Popup
    addV(
      addButton(scene, cx - 204, py - 66, '+9999 ', {
        width: 126,
        height: 44,
        fill: 0x0284c7,
        fontSize: 15,
        onClick: () => applyDev({ ...meta, crystals: meta.crystals + 9999 }),
      }).setDepth(57),
    );
    addV(
      addButton(scene, cx - 68, py - 66, '全關+連戰', {
        width: 128,
        height: 44,
        fill: 0x7c3aed,
        fontSize: 15,
        onClick: () => applyDev({ ...meta, maxUnlockedLoop: MAX_ADVENTURE_LOOP, bossRushUnlocked: true }),
      }).setDepth(57),
    );
    addV(
      addButton(scene, cx + 68, py - 66, '★ 全裝+Skin', {
        width: 128,
        height: 44,
        fill: 0x059669,
        fontSize: 15,
        onClick: () =>
          applyDev({
            ...meta,
            ownedWeapons: WEAPON_CATALOG.map((w) => w.id),
            ownedArmors: ARMOR_CATALOG.map((a) => a.id),
            ownedShields: SHIELD_CATALOG.map((s) => s.id),
            unlockedWeaponSkins: WEAPON_CATALOG.map((w) => w.id),
            unlockedArmorSkins: ARMOR_CATALOG.map((a) => a.id),
          }),
      }).setDepth(57),
    );
    addV(
      addButton(scene, cx + 204, py - 66, '暮星解鎖', {
        width: 126,
        height: 44,
        fill: 0xd97706,
        fontSize: 15,
        onClick: () => {
          applyDev({ ...meta, maxUnlockedLoop: Math.max(meta.maxUnlockedLoop, 26), goddessIntroSeen: false }, true);
          openGoddessUnlockModal();
        },
      }).setDepth(57),
    );

    // Row 2 & 3: Quick Stage Jump Presets
    addV(
      scene.add
        .text(cx, py - 18, '快速跳關（同時解鎖該關進度）：', {
          fontFamily: font,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setDepth(57),
    );

    const presets = [1, 5, 6, 11, 16, 21, 25, 26, 30, 50];
    presets.forEach((stageNum, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const bx = cx - 208 + col * 104;
      const by = py + 24 + row * 52;
      addV(
        addButton(scene, bx, by, `LV ${stageNum}`, {
          width: 94,
          height: 40,
          fill: stageNum >= 26 ? 0x9333ea : 0x312e81,
          fontSize: 15,
          onClick: () => jumpTo(stageNum),
        }).setDepth(57),
      );
    });

    // Bottom row: -1 / +1 exact step + Reset Save
    addV(
      addButton(scene, cx - 180, py + 136, '◀ 關卡 -1', {
        width: 148,
        height: 40,
        fill: 0x334155,
        fontSize: 15,
        onClick: () => jumpTo(Math.max(1, meta.loop - 1)),
      }).setDepth(57),
    );
    addV(
      addButton(scene, cx, py + 136, '關卡 +1 ▶', {
        width: 148,
        height: 40,
        fill: 0x334155,
        fontSize: 15,
        onClick: () => jumpTo(meta.loop + 1),
      }).setDepth(57),
    );
    addV(
      addButton(scene, cx + 180, py + 136, '重置存檔', {
        width: 148,
        height: 40,
        fill: 0xb91c1c,
        fontSize: 15,
        onClick: () => applyDev(defaultMeta()),
      }).setDepth(57),
    );
  };

  void kit.save
    .getJSON<unknown>(META_SAVE_KEY, null)
    .then((raw) => {
      if (!alive) return;
      meta = sanitizeMeta(raw);
      render();
      if (shouldShowGoddessUnlockPopup(meta)) {
        openGoddessUnlockModal();
      }
    })
    .catch(() => {
      if (!alive) return;
      meta = defaultMeta();
      render();
    });
}
