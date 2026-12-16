/**
 * Adventure trophies and the relic unlocks they grant (spec 8). Kept apart
 * from `trophies.ts` (the endless-mode career trophies and their 67-entry
 * contract); the storage key is its own too. Each trophy unlocks exactly one
 * of the six non-starter relics.
 */
import { t } from "../i18n";
import { STARTER_RELIC_IDS } from "./relics";
import type { KeyValueStore } from "./storage";

export const ADVENTURE_TROPHY_KEY = "mathMerge10AdventureTrophies";

export interface AdventureTrophyDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  /** The relic this trophy adds to the opening pool. */
  relicId: string;
}

/** What the run layer reports; `maxChain` = most pairs cleared by one slide this battle. */
export type AdventureTrophyEvent =
  | { type: "battleWon"; enemyId: string; overloads: number; maxChain: number; stonesBroken: number }
  | { type: "runWon" };

interface TrophyRule extends AdventureTrophyDef {
  check: (event: AdventureTrophyEvent) => boolean;
}

const RULES: readonly TrophyRule[] = [
  { id: "adv_treeKing", name: t("treeKingTrophy"), icon: "🌳", relicId: "forestHeart",
    description: t("treeKingTrophyDesc"),
    check: (e) => e.type === "battleWon" && e.enemyId === "treeKing" },
  { id: "adv_iceQueen", name: t("iceQueenTrophy"), icon: "❄️", relicId: "iceShard",
    description: t("iceQueenTrophyDesc"),
    check: (e) => e.type === "battleWon" && e.enemyId === "iceQueen" },
  { id: "adv_clear", name: t("clearTrophy"), icon: "👑", relicId: "voidEye",
    description: t("clearTrophyDesc"),
    check: (e) => e.type === "runWon" },
  { id: "adv_overload3", name: t("surgeTrophy"), icon: "🔥", relicId: "surgeConduit",
    description: t("surgeTrophyDesc"),
    check: (e) => e.type === "battleWon" && e.overloads >= 3 },
  { id: "adv_chain3", name: t("chainTrophy"), icon: "⚡", relicId: "inlayHammer",
    description: t("chainTrophyDesc"),
    check: (e) => e.type === "battleWon" && e.maxChain >= 3 },
  { id: "adv_stones6", name: t("stonesTrophy"), icon: "🪨", relicId: "magmaCore",
    description: t("stonesTrophyDesc"),
    check: (e) => e.type === "battleWon" && e.stonesBroken >= 6 },
];

export const ADVENTURE_TROPHIES: readonly AdventureTrophyDef[] = RULES.map(
  ({ check: _check, ...def }) => def,
);

export function getAdventureTrophy(id: string): AdventureTrophyDef | undefined {
  return ADVENTURE_TROPHIES.find((t) => t.id === id);
}

/** trophy id -> unlock timestamp. Corrupt storage reads as "nothing unlocked". */
export function loadAdventureTrophies(store: KeyValueStore): Record<string, number> {
  try {
    const raw = store.readItem
      ? store.readItem(ADVENTURE_TROPHY_KEY, (candidate) => {
        try {
          const value: unknown = JSON.parse(candidate);
          return value !== null && typeof value === "object" && !Array.isArray(value);
        } catch { return false; }
      })
      : store.getItem(ADVENTURE_TROPHY_KEY);
    const parsed: unknown = JSON.parse(raw ?? "{}");
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, number> = {};
    Object.entries(parsed).forEach(([id, at]) => {
      if (getAdventureTrophy(id) && typeof at === "number") result[id] = at;
    });
    return result;
  } catch {
    return {};
  }
}

/** Record an event; returns the ids of the trophies it unlocked for the first time. */
export function checkAdventureTrophies(
  event: AdventureTrophyEvent,
  store: KeyValueStore,
  now: number = Date.now(),
): string[] {
  const unlocked = loadAdventureTrophies(store);
  const fresh = RULES.filter((rule) => !(rule.id in unlocked) && rule.check(event)).map((rule) => rule.id);
  if (fresh.length === 0) return [];
  fresh.forEach((id) => {
    unlocked[id] = now;
  });
  try {
    store.setItem(ADVENTURE_TROPHY_KEY, JSON.stringify(unlocked));
  } catch {
    /* storage full or unavailable: the unlock just will not persist */
  }
  return fresh;
}

/** The relic pool for a new run: the 6 opening relics plus one per unlocked trophy. */
export function unlockedRelicIds(store: KeyValueStore): string[] {
  const unlocked = loadAdventureTrophies(store);
  const earned = ADVENTURE_TROPHIES.filter((t) => t.id in unlocked).map((t) => t.relicId);
  return [...STARTER_RELIC_IDS, ...earned];
}
