import Phaser from 'phaser';
import { ensureTextures, getKit, type Kit } from '@gf/game-kit';
import { ensureChronoBladeArt } from './art.ts';
import { DEFAULT_TIER, isTierUnlocked, TIER_IDS, TIERS, type TierId } from './difficulty.ts';
import { META_KEY } from './PlayScene.ts';
import {
  defaultMeta,
  MAX_UPGRADE_RANK,
  purchaseCampUpgrade,
  sanitizeMeta,
  unlockOrEquipWeapon,
  UPGRADE_COSTS,
  UPGRADE_KEYS,
  WEAPONS,
  type MetaSave,
} from './sim.ts';
import { addFantasyButton, drawFantasyPanel } from './ui.ts';

export class CampScene extends Phaser.Scene {
  private kit!: Kit;
  private meta: MetaSave = defaultMeta();
  private layer: Phaser.GameObjects.GameObject[] = [];
  private muteIcon?: Phaser.GameObjects.Image;
  private choice: TierId = DEFAULT_TIER;
  private ready = false;
  private starting = false;
  private pendingSave = Promise.resolve();
  private saveError?: Phaser.GameObjects.Text;

  constructor() {
    super('Camp');
  }

  create(): void {
    this.kit = getKit(this);
    ensureTextures(this, this.kit.theme);
    ensureChronoBladeArt(this);
    this.layer = [];
    this.ready = false;
    this.starting = false;
    this.saveError = undefined;

    const { width, height } = this.scale;
    const g = this.add.graphics();
    g.fillStyle(0x120926, 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(0x21143d, 0.92);
    g.fillRect(0, 0, width, 86);
    g.lineStyle(3, 0xffd95a, 0.85);
    g.lineBetween(0, 86, width, 86);

    addFantasyButton(this, 82, 43, this.kit.t('back'), {
      width: 120,
      height: 48,
      fill: 0x475569,
      shade: 0x1e293b,
      border: 0x94a3b8,
      fontSize: 19,
      onClick: () => {
        this.kit.audio.sfx('click');
        this.kit.goTo('GKTitle');
      },
    });

    this.add
      .text(width / 2, 43, this.kit.t('campTitle'), {
        fontFamily: this.kit.theme.font,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffd95a',
        stroke: '#18102b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    addFantasyButton(this, width - 46, 43, '', {
      width: 50,
      height: 48,
      fill: 0x2b1e4a,
      shade: 0x1a1130,
      border: 0x42f5ff,
      onClick: () => {
        void this.kit.audio.toggleMute().then(() => {
          this.muteIcon?.setTexture(this.kit.audio.muted ? 'cb-icon-sound-off' : 'cb-icon-sound-on');
        });
      },
    });
    this.muteIcon = this.add
      .image(width - 46, 43, this.kit.audio.muted ? 'cb-icon-sound-off' : 'cb-icon-sound-on')
      .setScale(0.54)
      .setDepth(5);

    let alive = true;
    const startRun = async (): Promise<void> => {
      if (!alive || !this.ready || this.starting) return;
      this.starting = true;
      this.saveError?.destroy();
      this.saveError = undefined;
      const next = { ...this.meta, difficulty: this.choice };
      try {
        await this.pendingSave;
        if (!alive) return;
        await this.kit.save.setJSON(META_KEY, next);
      } catch {
        if (alive) {
          this.starting = false;
          this.saveError = this.add.text(width / 2, 701, this.kit.t('resultsSaveError'), {
            fontFamily: this.kit.theme.font, fontSize: '17px', color: '#ff899b',
          }).setOrigin(0.5);
        }
        return;
      }
      if (!alive) return;
      this.kit.audio.sfx('medal');
      this.kit.start();
    };
    addFantasyButton(this, width / 2, 656, this.kit.t('campPlay'), {
      width: 250,
      height: 56,
      fill: 0xf08c18,
      shade: 0x995312,
      border: 0xffd95a,
      fontSize: 24,
      onClick: () => void startRun(),
    }).setName('cb-camp-play');

    const onKey = (e: KeyboardEvent): void => {
      if (!alive || !this.ready || this.starting || e.repeat) return;
      if (e.code === 'KeyR') {
        void startRun();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        const direction = e.code === 'ArrowLeft' ? -1 : 1;
        this.selectTier(TIER_IDS[TIER_IDS.indexOf(this.choice) + direction]);
      } else if (/^Digit[1-5]$/.test(e.code)) {
        this.selectTier(TIER_IDS[Number(e.code.slice(-1)) - 1]);
      }
    };
    window.addEventListener('keydown', onKey, true);
    this.events.once('shutdown', () => {
      alive = false;
      window.removeEventListener('keydown', onKey, true);
    });

    void this.kit.save
      .getJSON<unknown>(META_KEY, null)
      .then((raw) => {
        if (!alive) return;
        this.meta = sanitizeMeta(raw ?? defaultMeta());
        this.choice = this.meta.difficulty;
        this.ready = true;
        this.render();
      })
      .catch(() => {
        if (!alive) return;
        this.meta = defaultMeta();
        this.choice = this.meta.difficulty;
        this.ready = true;
        this.render();
      });
  }

  private selectTier(tier: TierId | undefined): void {
    if (this.starting || !tier || tier === this.choice || !isTierUnlocked(tier, this.meta.clearedTiers)) return;
    this.choice = tier;
    this.kit.audio.sfx('click');
    this.render();
  }

  private persist(next: MetaSave): void {
    if (this.starting) return;
    this.meta = next;
    this.pendingSave = this.pendingSave.then(() => this.kit.save.setJSON(META_KEY, next)).catch(() => {
      // The next save writes the complete in-memory snapshot.
    });
    this.render();
  }

  private render(): void {
    for (const o of this.layer) o.destroy();
    this.layer = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.layer.push(o);
      return o;
    };

    const { width } = this.scale;
    const font = this.kit.theme.font;

    // Shards Counter in Header
    add(drawFantasyPanel(this, width - 174, 43, 156, 46, { border: 0x42f5ff }));
    add(this.add.image(width - 224, 43, 'cb-shard').setScale(0.58));
    add(
      this.add
        .text(width - 202, 43, `${this.meta.shards}`, {
          fontFamily: font,
          fontSize: '23px',
          fontStyle: 'bold',
          color: '#42f5ff',
          stroke: '#18102b',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5),
    );

    // Section 1: 5 Permanent Upgrades
    add(
      this.add.text(44, 102, this.kit.t('campUpgrades'), {
        fontFamily: font,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffd95a',
      }),
    );

    const cardW = 228;
    const cardH = 154;
    const gap = 16;
    const startX = width / 2 - 2 * (cardW + gap);
    UPGRADE_KEYS.forEach((key, i) => {
      const cx = startX + i * (cardW + gap);
      const cy = 206;
      const rank = this.meta.upgrades[key];
      const maxed = rank >= MAX_UPGRADE_RANK;
      const cost = maxed ? 0 : UPGRADE_COSTS[rank]!;
      const canBuy = !maxed && this.meta.shards >= cost;

      add(drawFantasyPanel(this, cx, cy, cardW, cardH, { border: canBuy ? 0xffd95a : 0x475569 }));
      add(
        this.add
          .text(cx, cy - 50, this.kit.t(`upg.${key}.name`), {
            fontFamily: font,
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#fff6cf',
            align: 'center',
          })
          .setOrigin(0.5),
      );
      add(
        this.add
          .text(cx, cy - 16, this.kit.t(`upg.${key}.desc`), {
            fontFamily: font,
            fontSize: '15px',
            color: '#cbd5e1',
            align: 'center',
            wordWrap: { width: cardW - 26 },
          })
          .setOrigin(0.5),
      );

      for (let p = 0; p < MAX_UPGRADE_RANK; p++) {
        add(
          this.add
            .rectangle(cx - 56 + p * 28, cy + 17, 22, 10, p < rank ? 0xffd95a : 0x120926)
            .setStrokeStyle(1, p < rank ? 0xfff6cf : 0x475569),
        );
      }

      add(
        addFantasyButton(this, cx, cy + 49, maxed ? this.kit.t('padMax') : `${cost}`, {
          width: 170,
          height: 38,
          fill: maxed ? 0x334155 : canBuy ? 0x16a34a : 0x1e293b,
          shade: maxed ? 0x1e293b : canBuy ? 0x14532d : 0x0f172a,
          border: canBuy ? 0xffd95a : 0x475569,
          fontSize: 18,
          iconKey: maxed ? undefined : 'cb-shard',
          iconScale: 0.45,
          disabled: !canBuy,
          onClick: () => {
            const next = purchaseCampUpgrade(this.meta, key);
            if (!next) return;
            this.kit.audio.sfx('medal');
            this.persist(next);
          },
        }),
      );
    });

    // Section 2: 3 Unlockable Weapons (Distinct Combat Playstyles!)
    add(
      this.add.text(44, 297, this.kit.t('campWeapons'), {
        fontFamily: font,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#42f5ff',
      }),
    );

    const wCardW = 380;
    const wCardH = 154;
    const wGap = 24;
    const wStartX = width / 2 - (wCardW + wGap);
    WEAPONS.forEach((w, i) => {
      const cx = wStartX + i * (wCardW + wGap);
      const cy = 402;
      const owned = this.meta.unlockedWeapons.includes(w.id);
      const equipped = this.meta.equippedWeapon === w.id;
      const canUnlock = !owned && this.meta.shards >= w.unlockCost;

      add(drawFantasyPanel(this, cx, cy, wCardW, wCardH, { border: equipped ? 0x2ee88a : owned ? 0x42f5ff : 0x475569 }));
      add(this.add.image(cx - 122, cy - 16, `cb-weapon-${w.id}`).setScale(0.76).setRotation(0.35));
      add(
        this.add
          .text(cx + 32, cy - 48, this.kit.t(`weapon.${w.id}.name`), {
            fontFamily: font,
            fontSize: '21px',
            fontStyle: 'bold',
            color: '#fff6cf',
          })
          .setOrigin(0.5),
      );
      add(
        this.add
          .text(cx + 32, cy - 16, this.kit.t(`weapon.${w.id}.desc`), {
            fontFamily: font,
            fontSize: '15px',
            color: '#cbd5e1',
            align: 'center',
            wordWrap: { width: 224 },
          })
          .setOrigin(0.5),
      );

      const label = equipped ? this.kit.t('equipped') : owned ? this.kit.t('equip') : `${w.unlockCost}`;
      add(
        addFantasyButton(this, cx + 32, cy + 47, label, {
          width: 196,
          height: 38,
          fill: equipped ? 0x16a34a : owned ? 0x0284c7 : canUnlock ? 0xd97706 : 0x1e293b,
          shade: equipped ? 0x14532d : owned ? 0x0c4a6e : canUnlock ? 0x78350f : 0x0f172a,
          border: equipped ? 0x86efac : 0xffd95a,
          fontSize: 18,
          iconKey: owned ? undefined : 'cb-shard',
          iconScale: 0.45,
          disabled: equipped || (!owned && !canUnlock),
          onClick: () => {
            const next = unlockOrEquipWeapon(this.meta, w.id);
            if (!next) return;
            this.kit.audio.sfx('newBest');
            this.persist(next);
          },
        }),
      );
    });

    TIER_IDS.forEach((id, index) => {
      const tier = TIERS[id];
      const locked = !isTierUnlocked(id, this.meta.clearedTiers);
      const selected = this.choice === id;
      const cx = startX + index * (cardW + gap);
      const pill = add(addFantasyButton(this, cx, 557, '', {
        width: cardW, height: 104,
        fill: selected ? 0x9f5225 : 0x3b2868,
        shade: selected ? 0x63331c : 0x1e1338,
        border: selected ? 0xffd95a : 0x947db7,
        disabled: locked,
        onClick: () => this.selectTier(id),
      })).setName(`cb-tier-${id}`).setData('selected', selected).setData('locked', locked);
      const label = (y: number, value: string, size: number, color: string) => {
        pill.add(this.add.text(0, y, value, { fontFamily: font, fontSize: `${size}px`, color }).setOrigin(0.5));
      };
      label(-31, this.kit.t(`tier.${id}`), 22, '#fff6cf');
      label(-9, '☠'.repeat(tier.skulls), 17, '#ffd95a');
      label(10, this.kit.t('tierShards').replace('{n}', String(tier.shardMult)), 18, '#e2e8f0');
      if (tier.parryRequired) label(28, this.kit.t('tierParryRequired'), 16, '#ffd95a');
      if (locked && tier.unlockAfter) {
        const condition = this.kit.t('tierUnlock').replace('{tier}', this.kit.t(`tier.${tier.unlockAfter}`));
        label(44, `🔒 ${condition}`, 15, '#e2e8f0');
      }
    });
  }
}
