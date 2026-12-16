/**
 * Modular feature toggles (Two-Way Door).
 * Flip any flag to `false` to cleanly disable that mechanic & its UI without breaking the rest of the game.
 */
export const FEATURES = {
  preRunBoosts: true,
  shieldsAnd2H: true,
  critAndEvasion: true,
  bossCombo: true,
  mapPois: true,
  chapterSelect: true,
} as const;

export type SpeedrunMedal = 'S' | 'A' | 'B';

export function medalForTimeLeft(timeLeft: number): SpeedrunMedal {
  if (timeLeft >= 15) return 'S';
  if (timeLeft >= 7) return 'A';
  return 'B';
}

export function medalRank(m: SpeedrunMedal | undefined): number {
  return m === 'S' ? 3 : m === 'A' ? 2 : m === 'B' ? 1 : 0;
}

/**
 * Centralized, reversible balance configuration (Two-Way Door).
 * Tune any curve here and run `npx vitest run games/chrono-rush` to verify Loop 1..15 remains fair & beatable.
 */
export const BALANCE = {
  baseRunSeconds: 20,
  reviveBonusSeconds: 10,
  goddessBonusSeconds: 10,
  princeAtkMult: 1.25,
  princeDashCdMult: 0.75, // -25% Dash CD
  princeMaxHpMult: 0.65, // -35% Max HP (Glass Cannon)
  princeKillsPerPolish: 3, // Every 3 overworld kills -> +1 Weapon & Armor Polish (LV 5 MAX at 15 kills)
  princeKillsPerBloodlust: 5, // Every 5 overworld kills -> +10% Boss DMG (max +40% at 20 kills)
  princeBloodlustMaxStacks: 4,
  timeUpgradeSecPerRank: 3, // Chrono Hourglass: +3s per rank (max 5 -> 35s)

  // Boss Rush Mode (unlocked after clearing Stage 50)
  // Boss HP scales smoothly and caps at 22,000 so high waves stay skill-based (dodging & combo) instead of impossible HP sponges!
  bossRushStartLevel: 25,
  bossRushKillBonusSec: 8,
  bossRushKillHealRatio: 0.35,
  bossRushHpCap: 22000,
  bossRushHp: (wave: number): number => {
    const w = Math.max(1, Math.floor(wave));
    return Math.min(22000, Math.round(11000 + (w - 1) * 850));
  },
  bossRushAtk: (wave: number): number => {
    const w = Math.max(1, Math.floor(wave));
    return Math.min(640, Math.round(340 + (w - 1) * 15));
  },

  // Skin Mastery bonus: rewards collecting LV 5 polished skins without breaking late-game math
  weaponSkinAtkPct: 0.04, // +4% ATK per unlocked weapon skin (max 7 -> +28%)
  armorSkinDefHpPct: 0.04, // +4% DEF & Max HP per unlocked armor skin (max 7 -> +28%)

  // Boss Arena Combo: consecutive hits without taking fireball damage
  bossComboStep: 0.2, // +20% damage per streak hit
  bossComboMaxMult: 2.0, // cap at 2.0x (Excalibur heroic raises to 2.5x)

  // Piercing damage floors so DEF helps greatly, yet Boss hits & fireballs always stay dangerous
  bossMeleeMinAtkRatio: 0.2,
  bossFireballMinAtkRatio: 0.22,
  mobMinAtkRatio: 0.15,

  // Progressive Loop 1..50+ Boss curve:
  // - Loops 1..5: onboarding arc with preparation required
  // - Loops 6..25: smooth mid/late-game ramp across Chapters 2..5
  // - Loops 26..50+: Hard Mode (True) ramp tuned so Loop 50 is genuinely thrilling yet fairly beatable when maxed out!
  bossHp: (loop: number): number => {
    const l = Math.max(1, Math.floor(loop));
    if (l <= 5) {
      const onboardingHp = [900, 1050, 1060, 1080, 1150];
      return onboardingHp[l - 1];
    }
    if (l <= 25) {
      return Math.round(1400 + (l - 5) * 126.5 + Math.pow(l - 5, 2) * 17);
    }
    // Hard Mode continues the Stage 25 curve
    const extra = l - 25;
    return Math.round(10730 + extra * 148 + Math.pow(extra, 1.5) * 14);
  },
  bossAtk: (loop: number): number => {
    const l = Math.max(1, Math.floor(loop));
    if (l <= 5) return [26, 31, 37, 46, 57][l - 1];
    if (l <= 25) {
      return Math.round(26 + (l - 1) * 7 + Math.pow(l - 1, 1.4) * 1.45);
    }
    // Hard Mode (Loops 26..50+): scales smoothly from 317 at Loop 25 to ~452 at Loop 50 (dangerous yet survivable!)
    const extra = l - 25;
    return Math.round(317 + extra * 5.0 + Math.pow(extra, 1.15) * 0.25);
  },
  bossDef: (loop: number): number => loop <= 5 ? 24 + loop * 7 : Math.round(59 + Math.min(10, loop - 5) * 11 + Math.max(0, loop - 15) * 6.6),

  // Overworld mob scaling (gentle in Loops 1..5 onboarding, accelerating smoothly in Loop 6..25, controlled in Hard Mode 26..50)
  mobStatScale: (loop: number): number => {
    const l = Math.max(1, Math.floor(loop));
    if (l <= 5) return 1 + (l - 1) * 0.22;
    if (l <= 25) return 1 + (l - 1) * 0.25 + Math.pow(l - 1, 1.55) * 0.032;
    return 11.41 + (l - 25) * 0.28;
  },
  mobRewardScale: (loop: number): number => 1 + (loop - 1) * 0.28,

  // Crystal economy (sqrt curve prevents runaway inflation; paced for meaningful long-term camp progression)
  crystalPerLevel: 0.5,
  crystalPerKill: 0.3,
  crystalBossDamageMax: 7,
  crystalBossClear: (loop: number): number => 8 + Math.round(Math.sqrt(Math.max(1, loop)) * 8),
  secondsBonusPerRank: 0.04,
} as const;

export type DefeatTipKey =
  | 'tip.buyArmor'
  | 'tip.buyWeapon'
  | 'tip.buySpeed'
  | 'tip.buyTime'
  | 'tip.unlockSkins'
  | 'tip.polishGear'
  | 'tip.fortify'
  | 'tip.dodgeCombo';

export interface DefeatDiagnosisInput {
  reason: 'victory' | 'timeUp' | 'defeated';
  bossHpRatio: number;
  weaponPolishLv: number;
  armorPolishLv: number;
  ownedWeaponsCount: number;
  ownedArmorsCount: number;
  unlockedSkinsCount: number;
  atkRank: number;
  defRank: number;
  spdRank: number;
  timeRank: number;
}

/** Suggests the single most helpful upgrade or tactic based on how the run ended. */
export function diagnoseDefeat(input: DefeatDiagnosisInput): DefeatTipKey | null {
  if (input.reason === 'victory') return null;

  if (input.reason === 'defeated') {
    if (input.weaponPolishLv < 2) return 'tip.polishGear';
    if (input.armorPolishLv < 2) return 'tip.fortify';
    if (input.defRank < 6 || input.ownedArmorsCount < 3) return 'tip.buyArmor';
    if (input.unlockedSkinsCount < 4) return 'tip.unlockSkins';
    return 'tip.dodgeCombo';
  }

  // reason === 'timeUp'
  if (input.bossHpRatio >= 0.99) {
    // Didn't reach or barely touched the Boss
    return input.spdRank <= input.timeRank ? 'tip.buySpeed' : 'tip.buyTime';
  }
  if (input.weaponPolishLv < 3) return 'tip.polishGear';
  if (input.atkRank < 6 || input.ownedWeaponsCount < 3) return 'tip.buyWeapon';
  if (input.timeRank < 3) return 'tip.buyTime';
  if (input.unlockedSkinsCount < 4) return 'tip.unlockSkins';
  return 'tip.dodgeCombo';
}
