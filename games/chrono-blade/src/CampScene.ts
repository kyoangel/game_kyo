import Phaser from 'phaser';
import { ensureTextures, getKit, type Kit } from '@gf/game-kit';
import { ensureChronoBladeArt } from './art.ts';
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

  constructor() {
    super('Camp');
  }

  create(): void {
    this.kit = getKit(this);
    ensureTextures(this, this.kit.theme);
    ensureChronoBladeArt(this);
    this.layer = [];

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
      .text(width / 2 - 40, 43, this.kit.t('campTitle'), {
        fontFamily: this.kit.theme.font,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffd95a',
        stroke: '#18102b',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    addFantasyButton(this, width - 252, 43, '', {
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
      .image(width - 252, 43, this.kit.audio.muted ? 'cb-icon-sound-off' : 'cb-icon-sound-on')
      .setScale(0.54)
      .setDepth(5);

    addFantasyButton(this, width - 116, 43, this.kit.t('playAgain'), {
      width: 196,
      height: 50,
      fill: 0xf08c18,
      shade: 0x995312,
      border: 0xffd95a,
      fontSize: 20,
      onClick: () => {
        this.kit.audio.sfx('medal');
        this.kit.start();
      },
    });

    let alive = true;
    const onKey = (e: KeyboardEvent): void => {
      if (!alive) return;
      if (e.code === 'KeyR') {
        this.kit.audio.sfx('medal');
        this.kit.start();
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
        this.render();
      })
      .catch(() => {
        if (!alive) return;
        this.meta = defaultMeta();
        this.render();
      });
  }

  private persist(next: MetaSave): void {
    this.meta = next;
    void this.kit.save.setJSON(META_KEY, next);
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
    add(drawFantasyPanel(this, width - 374, 43, 156, 46, { border: 0x42f5ff }));
    add(this.add.image(width - 424, 43, 'cb-shard').setScale(0.58));
    add(
      this.add
        .text(width - 402, 43, `${this.meta.shards}`, {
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
      this.add.text(44, 114, this.kit.t('campUpgrades'), {
        fontFamily: font,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffd95a',
      }),
    );

    const cardW = 228;
    const cardH = 226;
    const gap = 16;
    const startX = width / 2 - 2 * (cardW + gap);
    UPGRADE_KEYS.forEach((key, i) => {
      const cx = startX + i * (cardW + gap);
      const cy = 262;
      const rank = this.meta.upgrades[key];
      const maxed = rank >= MAX_UPGRADE_RANK;
      const cost = maxed ? 0 : UPGRADE_COSTS[rank]!;
      const canBuy = !maxed && this.meta.shards >= cost;

      add(drawFantasyPanel(this, cx, cy, cardW, cardH, { border: canBuy ? 0xffd95a : 0x475569 }));
      add(
        this.add
          .text(cx, cy - 72, this.kit.t(`upg.${key}.name`), {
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
          .text(cx, cy - 28, this.kit.t(`upg.${key}.desc`), {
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
            .rectangle(cx - 56 + p * 28, cy + 20, 22, 10, p < rank ? 0xffd95a : 0x120926)
            .setStrokeStyle(1, p < rank ? 0xfff6cf : 0x475569),
        );
      }

      add(
        addFantasyButton(this, cx, cy + 72, maxed ? this.kit.t('padMax') : `${cost}`, {
          width: 170,
          height: 44,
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
      this.add.text(44, 404, this.kit.t('campWeapons'), {
        fontFamily: font,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#42f5ff',
      }),
    );

    const wCardW = 380;
    const wCardH = 224;
    const wGap = 24;
    const wStartX = width / 2 - (wCardW + wGap);
    WEAPONS.forEach((w, i) => {
      const cx = wStartX + i * (wCardW + wGap);
      const cy = 556;
      const owned = this.meta.unlockedWeapons.includes(w.id);
      const equipped = this.meta.equippedWeapon === w.id;
      const canUnlock = !owned && this.meta.shards >= w.unlockCost;

      add(drawFantasyPanel(this, cx, cy, wCardW, wCardH, { border: equipped ? 0x2ee88a : owned ? 0x42f5ff : 0x475569 }));
      add(this.add.image(cx - 122, cy - 16, `cb-weapon-${w.id}`).setScale(0.76).setRotation(0.35));
      add(
        this.add
          .text(cx + 32, cy - 64, this.kit.t(`weapon.${w.id}.name`), {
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
        addFantasyButton(this, cx + 32, cy + 62, label, {
          width: 196,
          height: 46,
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
  }
}
