import { MAX_ELIXIR_STACKS, MAX_POLISH_LV } from './gear.ts';
import type { HeroStats } from './systems.ts';

export const STALL_ITEMS = ['weapon', 'armor', 'heal', 'elixir'] as const;
export type StallItem = (typeof STALL_ITEMS)[number];
export const STALL_RESERVE = 3;
export const MONSTER_SECONDS = [0, 1, 1.5, 2, 0] as const;

export function claimMonsterSeconds(spawn: { timeClaimed: boolean }, zone: 1 | 2 | 3 | 4, multiplier: number): number {
  if (spawn.timeClaimed) return 0;
  spawn.timeClaimed = true;
  return Math.round(MONSTER_SECONDS[zone] * multiplier * 10) / 10;
}

export function timeCrystalBonus(timeLeft: number): number {
  return Math.floor(Math.max(0, timeLeft));
}

export function quoteStall(hero: HeroStats, item: StallItem, timeLeft: number) {
  const level = {
    weapon: hero.weaponPolishLv,
    armor: hero.armorPolishLv,
    heal: 0,
    elixir: hero.elixirStacks,
  }[item];
  const price = hero.freeStallPurchases > 0 ? 0 : (item === 'heal' ? 3 : 2) + level + Number(hero.heroCharacter === 'goddess');
  const limit = item === 'elixir' ? MAX_ELIXIR_STACKS : MAX_POLISH_LV;
  const reason = !hero.canEnterVillage ? 'closed'
    : item === 'heal' && hero.hp >= hero.maxHp ? 'full'
      : level >= limit ? 'max'
        : timeLeft - price < STALL_RESERVE ? 'reserve'
          : null;
  return { price, reason } as const;
}

export function buyStallItem(hero: HeroStats, item: StallItem, timeLeft: number) {
  const quote = quoteStall(hero, item, timeLeft);
  if (quote.reason) return { ...quote, timeLeft, hitMax: false };
  if (hero.freeStallPurchases > 0) hero.freeStallPurchases--;
  let hitMax = false;
  switch (item) {
    case 'weapon': hitMax = ++hero.weaponPolishLv === MAX_POLISH_LV; break;
    case 'armor': hitMax = ++hero.armorPolishLv === MAX_POLISH_LV; break;
    case 'heal': hero.hp = hero.maxHp; break;
    case 'elixir': hero.elixirStacks++; break;
  }
  return { ...quote, timeLeft: timeLeft - quote.price, hitMax };
}
