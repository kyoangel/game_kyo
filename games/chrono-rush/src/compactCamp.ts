import type Phaser from 'phaser';
import { getKit } from '@gf/game-kit';
import { addRpgButton, drawRpgPanel } from './rpgUi.ts';
import { BOOST_CATALOG } from './boosts.ts';
import { compactCampLayout } from './layout.ts';
import { getChapterForLoop } from './chapters.ts';
import { ARMOR_CATALOG, SHIELD_CATALOG, WEAPON_CATALOG, armorAscendCost, effectiveArmorStats, effectiveShieldStats, effectiveWeaponStats, shieldAscendCost, weaponAscendCost } from './gear.ts';
import {
  UPGRADES, ascendArmor, ascendShield, ascendWeapon, buyOrEquipArmor, buyOrEquipShield, buyOrEquipWeapon, buyUpgrade,
  canAscendArmors, canAscendShields, canAscendWeapons, isBoostsUnlocked, selectArmorSkin, selectHeroCharacter, selectStageLoop,
  resolveHeroAppearance, selectWeaponSkin, togglePreRunBoost, upgradeCost, type MetaSave, type UpgradeId,
} from './meta.ts';
import { ensureHeroAppearance } from './pixelArt.ts';

export type CampTab = 'upgrades' | 'armory' | 'skins' | 'stages';
export const TALENT_ICONS: Record<UpgradeId, string> = {
  atk: 'px-icon-sword', def: 'px-icon-shield', spd: 'px-icon-boot', xp: 'px-icon-tome',
  gold: 'px-poi-time', startLv: 'px-icon-crown', time: 'px-poi-time', crit: 'px-icon-crit', eva: 'px-icon-eva',
};
const BOOST_ICONS = { speedPact: 'px-icon-boot', chronoDust: 'px-poi-time', slayerOil: 'px-icon-sword', goldPouch: 'px-crystal' };

interface Entry {
  title: string;
  detail: string;
  enabled: boolean;
  action: () => MetaSave | null;
  icon: string;
  effect: string;
  rank?: { current: number; max: number };
  crystal?: boolean;
}

export function drawCompactCamp(
  scene: Phaser.Scene, meta: MetaSave, tab: CampTab, page: number,
  onPage: (index: number) => void, onChange: (meta: MetaSave) => void, onRush: () => void,
) {
  const kit = getKit(scene);
  const t = (key: string) => kit.t(key);
  const entries: Entry[] = [];
  const row = (title: string, detail: string | number, enabled: boolean, action: Entry['action'],
    icon: string, effect = '', rank?: Entry['rank']) => {
    entries.push({ title, detail: String(detail), enabled, action, icon, effect, rank, crystal: typeof detail === 'number' });
  };
  const owned = (selected: boolean) => t(selected ? 'armory.equipped' : 'armory.equip');
  const locked = (loop: number) => `${t('armory.clearPrefix')}${loop - 1}${t('armory.clearSuffix')}`;

  if (tab === 'upgrades') {
    for (const spec of UPGRADES) {
      const rank = meta.ranks[spec.id];
      const price = upgradeCost(spec, rank);
      row(t(`upg.${spec.id}.name`),
        rank === spec.maxRank ? t('stall.max') : price,
        rank < spec.maxRank && meta.crystals >= price, () => buyUpgrade(meta, spec.id),
        TALENT_ICONS[spec.id], t(`upg.${spec.id}.desc`), { current: rank, max: spec.maxRank });
    }
  } else if (tab === 'armory') {
    for (const w of WEAPON_CATALOG) {
      const has = meta.ownedWeapons.includes(w.id);
      const open = meta.maxUnlockedLoop >= w.unlockLoop;
      const title = t(`weapon.${w.id}`);
      const stats = effectiveWeaponStats(w.id, meta.ascendedWeapons.includes(w.id));
      const ascended = effectiveWeaponStats(w.id, true);
      const effect = (stats: typeof ascended) => `+${stats.baseAtk} ATK · ${w.hands}H`;
      const icon = 'px-icon-sword';
      row(title, has ? owned(meta.equippedWeapon === w.id) : open ? w.unlockCost : locked(w.unlockLoop),
        has || (open && meta.crystals >= w.unlockCost), () => buyOrEquipWeapon(meta, w.id), icon, effect(stats));
      const price = weaponAscendCost(w.id);
      if (has && canAscendWeapons(meta) && price > 0 && !meta.ascendedWeapons.includes(w.id)) {
        row(`↑ ${title}`, price, meta.crystals >= price, () => ascendWeapon(meta, w.id), icon, effect(ascended));
      }
    }
    for (const a of ARMOR_CATALOG) {
      const has = meta.ownedArmors.includes(a.id);
      const open = meta.maxUnlockedLoop >= a.unlockLoop;
      const title = t(`armor.${a.id}`);
      const stats = effectiveArmorStats(a.id, meta.ascendedArmors.includes(a.id));
      const ascended = effectiveArmorStats(a.id, true);
      const effect = (stats: typeof ascended) => `+${stats.baseDef} DEF · +${stats.baseHp} HP`;
      const icon = ensureHeroAppearance(scene, 'wood', a.id, null, 'hero')[0];
      row(title, has ? owned(meta.equippedArmor === a.id) : open ? a.unlockCost : locked(a.unlockLoop),
        has || (open && meta.crystals >= a.unlockCost), () => buyOrEquipArmor(meta, a.id), icon, effect(stats));
      const price = armorAscendCost(a.id);
      if (has && canAscendArmors(meta) && price > 0 && !meta.ascendedArmors.includes(a.id)) {
        row(`↑ ${title}`, price, meta.crystals >= price, () => ascendArmor(meta, a.id), icon, effect(ascended));
      }
    }
    row(t('shield.none'), owned(meta.equippedShield === null), meta.equippedShield !== null, () => buyOrEquipShield(meta, null), 'px-icon-shield');
    for (const s of SHIELD_CATALOG) {
      const twoHanded = WEAPON_CATALOG.find((weapon) => weapon.id === meta.equippedWeapon)?.hands === 2;
      const has = meta.ownedShields.includes(s.id);
      const open = meta.maxUnlockedLoop >= s.unlockLoop;
      const title = t(`shield.${s.id}`);
      const stats = effectiveShieldStats(s.id, meta.ascendedShields.includes(s.id));
      const ascended = effectiveShieldStats(s.id, true);
      const effect = (stats: typeof ascended) => `+${stats.defBonus} DEF · +${stats.hpBonus} HP`;
      const icon = 'px-icon-shield';
      row(title, twoHanded ? t('armory.locked2H') : has ? owned(meta.equippedShield === s.id) : open ? s.unlockCost : locked(s.unlockLoop),
        !twoHanded && (has || (open && meta.crystals >= s.unlockCost)), () => buyOrEquipShield(meta, s.id), icon, effect(stats));
      const price = shieldAscendCost(s.id);
      if (has && canAscendShields(meta) && price > 0 && !meta.ascendedShields.includes(s.id)) {
        row(`↑ ${title}`, price, meta.crystals >= price, () => ascendShield(meta, s.id), icon, effect(ascended));
      }
    }
  } else if (tab === 'skins') {
    const { weaponLook, armorLook, shieldLook } = resolveHeroAppearance(meta);
    for (const hero of ['hero', 'goddess', 'prince'] as const) {
      const selected = meta.heroCharacter === hero;
      const enabled = selectHeroCharacter(meta, hero) !== null;
      row(t(`char.${hero}`), selected || enabled ? owned(selected) : t(hero === 'goddess' ? 'char.locked26' : 'char.locked50'),
        enabled, () => selectHeroCharacter(meta, hero), ensureHeroAppearance(scene, weaponLook, armorLook, shieldLook, hero)[0],
        t(`camp.heroEffect.${hero}`));
    }
    row(t('camp.defaultWeapon'), owned(meta.equippedWeaponSkin === null), meta.equippedWeaponSkin !== null, () => selectWeaponSkin(meta, null), 'px-icon-sword');
    row(t('camp.defaultArmor'), owned(meta.equippedArmorSkin === null), meta.equippedArmorSkin !== null, () => selectArmorSkin(meta, null), 'px-hero-0');
    for (const { id } of WEAPON_CATALOG) {
      const enabled = meta.unlockedWeaponSkins.includes(id) && meta.equippedWeaponSkin !== id;
      row(t(`weapon.${id}`), meta.unlockedWeaponSkins.includes(id) ? owned(meta.equippedWeaponSkin === id) : 'LV 5', enabled, () => selectWeaponSkin(meta, id), 'px-icon-sword');
    }
    for (const { id } of ARMOR_CATALOG) {
      const enabled = meta.unlockedArmorSkins.includes(id) && meta.equippedArmorSkin !== id;
      row(t(`armor.${id}`), meta.unlockedArmorSkins.includes(id) ? owned(meta.equippedArmorSkin === id) : 'LV 5', enabled, () => selectArmorSkin(meta, id), ensureHeroAppearance(scene, weaponLook, id, shieldLook, 'hero')[0]);
    }
  } else {
    if (isBoostsUnlocked(meta)) for (const boost of BOOST_CATALOG) {
      const armed = meta.activeBoosts.includes(boost.id);
      row(t(`boost.${boost.id}.name`), armed ? t('stages.armed') : boost.cost,
        armed || meta.crystals >= boost.cost, () => togglePreRunBoost(meta, boost.id), BOOST_ICONS[boost.id], t(`boost.${boost.id}.desc`));
    }
    for (let stage = 1; stage <= Math.min(50, Math.max(8, meta.maxUnlockedLoop + 3)); stage++) {
      const { chapter, roman } = getChapterForLoop(stage);
      const record = meta.stageRecords[String(stage)];
      row(`${stage} · ${t(`chapter.${chapter.id}`)} ${roman}`,
        stage === meta.loop ? '✓' : record ? `${record.medal}  ${record.bestTimeLeft.toFixed(1)} s` : stage <= meta.maxUnlockedLoop ? '→' : locked(stage),
        stage <= meta.maxUnlockedLoop, () => selectStageLoop(meta, stage), 'px-icon-crown');
    }
  }

  const objects: Phaser.GameObjects.GameObject[] = [];
  const layout = compactCampLayout(scene.scale.width, scene.scale.height);
  const pageCount = Math.max(1, Math.ceil(entries.length / layout.pageSize));
  const active = Math.min(page, pageCount - 1);
  entries.slice(active * layout.pageSize, (active + 1) * layout.pageSize).forEach((entry, index) => {
    const { x, y } = layout.card(index);
    const left = x - layout.cardWidth / 2;
    const right = x + layout.cardWidth / 2;
    const border = entry.enabled ? 0xa78bfa : 0x625287;
    objects.push(drawRpgPanel(scene, x, y, layout.cardWidth, 114, { fill: 0x211838, border }));
    objects.push(scene.add.rectangle(left + 48, y, 62, 72, 0x151023).setStrokeStyle(2, border));
    const icon = scene.add.image(left + 48, y, entry.icon);
    icon.setScale(Math.min(52 / icon.width, 66 / icon.height));
    objects.push(icon);
    const label = (value: string, offset: number, size: number, color: string) => scene.add.text(left + 88, y + offset, value, {
      fontFamily: kit.theme.font, fontSize: size, color, wordWrap: { width: layout.cardWidth - 278 },
    }).setOrigin(0, 0.5);
    objects.push(label(entry.title, entry.effect ? entry.rank ? -30 : -19 : 0, 24, '#fef9c3'));
    if (entry.effect) objects.push(label(entry.effect, entry.rank ? 0 : 20, 22, '#ddd6fe'));
    if (entry.rank) {
      for (let i = 0; i < entry.rank.max; i++) {
        objects.push(scene.add.circle(left + 94 + i * 16, y + 34, 5, i < entry.rank.current ? 0xfacc15 : 0x504165));
      }
    }
    objects.push(addRpgButton(scene, right - 90, y, entry.detail, {
      width: 156, height: 84, fontSize: 22,
      iconKey: entry.crystal ? 'px-crystal' : undefined, iconScale: 0.65,
      fill: entry.enabled ? 0x43318a : 0x251b3b, border, disabled: !entry.enabled,
      onClick: () => {
        const next = entry.action();
        if (next) onChange(next);
      },
    }));
  });
  const footer = (x: number, value: string, action: () => void, enabled: boolean, width = 110) => {
    objects.push(addRpgButton(scene, x, layout.footerY, value, {
      width, height: 84, fontSize: 24, fill: enabled ? 0x312e81 : 0x201930,
      onClick: () => { if (enabled) action(); },
    }));
  };
  footer(95, '◀', () => onPage(active - 1), active > 0);
  footer(scene.scale.width - 95, '▶', () => onPage(active + 1), active + 1 < pageCount);
  if (tab === 'stages' && meta.bossRushUnlocked) {
    footer(scene.scale.width / 2, t('bossRush.btn'), onRush, true, 370);
  } else if (pageCount > 1) {
    objects.push(scene.add.text(scene.scale.width / 2, layout.footerY, `${active + 1} / ${pageCount}`, {
      fontFamily: kit.theme.font, fontSize: 24, color: '#c4b5fd',
    }).setOrigin(0.5));
  }
  return objects;
}
