/**
 * Pure helpers for the adventure screen: text, icons, sizes and swipe maths.
 * No DOM, no Canvas, so all of it is unit-tested; `view.ts` only wires these
 * into elements. Text comes from the active dictionary.
 */
import { t } from "../i18n";
import { canMove, type Direction } from "../grid";
import {
  SPELLS,
  hasPlayableSpell,
  playableSpells,
  shouldOverload,
  type BattleEvent,
  type BattleHooksInput,
  type BattleState,
  type SpellId,
} from "./battle";
import type { CellPosition } from "../gridDiff";
import { ENEMIES, getEnemy, type Intent, type Zone } from "./enemies";
import { freezeMask } from "./intents";
import { getRelic } from "./relics";
import { TOTAL_BATTLES, type RewardOption, type RunState } from "./run";

export const SWIPE_MIN_PX = 30;

/** Same keys as endless mode: arrows and WASD. */
export const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

/** Dominant axis of a drag, or null when it is too short to count as a swipe. */
export function swipeDirection(dx: number, dy: number, minPx: number = SWIPE_MIN_PX): Direction | null {
  if (Math.abs(dx) < minPx && Math.abs(dy) < minPx) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

/** Height of everything on the adventure screen except the board (top bar, enemy card, hero row, spells, relics, log). */
export const ADV_CHROME_HEIGHT = 350;
export const ADV_SIDE_MARGIN = 24;
export const ADV_BOARD_MAX = 440;
export const ADV_BOARD_MIN = 200;

/** Square board size so that the whole adventure screen fits the viewport (iPhone 390x844 -> 366). */
export function boardPixelSize(viewportWidth: number, viewportHeight: number): number {
  const shortLandscape = viewportWidth >= 600 && viewportHeight <= 540 && viewportWidth > viewportHeight;
  const width = viewportWidth - (shortLandscape ? 324 : ADV_SIDE_MARGIN);
  const height = viewportHeight - (shortLandscape ? 16 : ADV_CHROME_HEIGHT);
  const size = Math.min(width, height, ADV_BOARD_MAX);
  return Math.max(ADV_BOARD_MIN, Math.floor(size));
}

export const ZONE_NAMES: Record<Zone, string> = { forest: t("forest"), ice: t("ice"), tower: t("tower") };
export const SPELL_ICONS: Record<SpellId, string> = { hammer: "🔨", addOne: "➕", bomb: "💣", shuffle: "🔀" };
export const SPELL_HELP: Record<SpellId, string> = {
  hammer: t("hammerHelp"),
  addOne: t("addOneHelp"),
  bomb: t("bombHelp"),
  shuffle: t("shuffleHelp"),
};

/** "Forest 1/3": zone name and the fight's place within the zone. */
export function stageLabel(battleIndex: number): string {
  const enemy = ENEMIES[battleIndex];
  return `${ZONE_NAMES[enemy.zone]} ${(battleIndex % 3) + 1}/3`;
}

export interface Pip {
  state: "done" | "current" | "todo";
  boss: boolean;
}

/** The 9-step progress strip: fights already won, the current one, and those still ahead. */
export function progressPips(run: RunState): Pip[] {
  const cleared = run.phase === "victory" ? TOTAL_BATTLES : run.phase === "reward" ? run.battleIndex + 1 : run.battleIndex;
  return ENEMIES.map((enemy, i) => ({
    boss: enemy.boss,
    state: i < cleared ? "done" : i === cleared && run.phase !== "victory" ? "current" : "todo",
  }));
}

export function intentView(intent: Intent): { icon: string; text: string } {
  switch (intent.kind) {
    case "attack":
      return { icon: "⚔", text: t("intentAttack", { n: intent.amount }) };
    case "rockfall":
      return { icon: "🪨", text: t("intentRockfall", { n: intent.amount }) };
    case "freeze":
      return { icon: "❄", text: intent.amount > 1 ? t("intentFreezeMany", { n: intent.amount }) : t("intentFreeze") };
    case "shield":
      return { icon: "🛡", text: t("intentShield", { n: intent.amount }) };
    case "scramble":
      return { icon: "🌀", text: t("intentScramble") };
    case "zero":
      return { icon: "⭕", text: t("intentZero") };
  }
}

/** One log line for an event, or null for events that only drive animation. */
export function describeEvent(event: BattleEvent): string | null {
  switch (event.type) {
    case "pairCleared":
      if (event.source === "addOne") return t("logAddOne");
      return event.chain ? t("logChain", { n: event.count, damage: event.damagePerPair }) : t(event.count === 1 ? "logPairsOne" : "logPairs", { n: event.count });
    case "stoneBroken":
      return t("logStone");
    case "thawed":
      return event.cause === "expired" ? t("logThawed") : null;
    case "intentFired": {
      const effect = event.effect;
      switch (effect.kind) {
        case "attack":
          return t("logAttack", { n: effect.damage });
        case "rockfall":
          return t(effect.placed.length === 1 ? "logRockfallOne" : "logRockfall", { n: effect.placed.length });
        case "freeze":
          return t(effect.frozen.length === 1 ? "logFreezeOne" : "logFreeze", { n: effect.frozen.length });
        case "shield":
          return t("logShield", { n: effect.gained });
        case "scramble":
          return t(effect.changed.length === 1 ? "logScrambleOne" : "logScramble", { n: effect.changed.length });
        case "zero":
          return t(effect.zeroed.length === 1 ? "logZeroOne" : "logZero", { n: effect.zeroed.length });
      }
      return null;
    }
    case "spellCast":
      return t("logCast", { spell: SPELLS[event.spell].name });
    case "overload":
      return event.hpLost > 0
        ? t(event.cleared.length === 1 ? "logSurgeHurtOne" : "logSurgeHurt", { hp: event.hpLost, n: event.cleared.length })
        : t(event.cleared.length === 1 ? "logSurgeOne" : "logSurge", { n: event.cleared.length });
    case "battleEnded":
      return event.result === "victory" ? t("logVictory") : t("logDefeat");
    default:
      return null;
  }
}

export interface EnemyActionCue {
  icon: string;
  text: string;
  /** Board cells the action touched (empty for shield / attack). */
  cells: CellPosition[];
}

const CUE_ICONS: Record<string, string> = {
  rockfall: "🪨",
  freeze: "❄",
  scramble: "🌀",
  zero: "⭕",
  shield: "🛡",
  attack: "⚔",
};

/** The banner for the last enemy action (intent or overload) in a batch of events, or null. */
export function enemyActionCue(events: BattleEvent[]): EnemyActionCue | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    let icon: string;
    let cells: CellPosition[];
    if (event.type === "overload") {
      icon = "💥";
      cells = event.cleared;
    } else if (event.type === "intentFired") {
      const effect = event.effect;
      icon = CUE_ICONS[effect.kind];
      switch (effect.kind) {
        case "rockfall":
          cells = effect.placed;
          break;
        case "freeze":
          cells = effect.frozen;
          break;
        case "scramble":
          cells = effect.changed.map(({ row, col }) => ({ row, col }));
          break;
        case "zero":
          cells = effect.zeroed;
          break;
        default:
          cells = [];
      }
    } else {
      continue;
    }
    const line = describeEvent(event);
    if (!line) continue;
    return { icon, text: `${icon} ${line}`, cells };
  }
  return null;
}

export function logLines(events: BattleEvent[]): string[] {
  return events.flatMap((event) => {
    const line = describeEvent(event);
    return line ? [line] : [];
  });
}

/** Total damage the hero dealt in a batch of events (for the floating "-N"). */
export function damageTotal(events: BattleEvent[]): number {
  return events.reduce((sum, e) => (e.type === "damageDealt" ? sum + e.amount : sum), 0);
}

/** HP the hero lost in a batch of events (for the floating "-N" on the hero). */
export function heroDamageTotal(events: BattleEvent[]): number {
  return events.reduce((sum, e) => (e.type === "heroHpChanged" && e.delta < 0 ? sum - e.delta : sum), 0);
}

export interface OfferView {
  icon: string;
  title: string;
  desc: string;
}

export function offerView(option: RewardOption): OfferView {
  switch (option.kind) {
    case "relic": {
      const relic = getRelic(option.relicId);
      return { icon: relic?.icon ?? "❓", title: relic?.name ?? t("unknownRelic"), desc: relic?.description ?? "" };
    }
    case "upgrade": {
      const spell = SPELLS[option.spell];
      return {
        icon: SPELL_ICONS[option.spell],
        title: t("upgradeTitle", { spell: spell.name }),
        desc: t("upgradeCost", { cost: spell.cost, next: spell.upgradedCost }),
      };
    }
    case "heal":
      return { icon: "❤️", title: t("healTitle", { n: option.amount }), desc: t("healDesc") };
  }
}

/** Modal heading for the pending choice. */
export function offerTitle(run: RunState): string {
  if (run.phase === "relicPick") return t("offerStarter");
  const boss = Boolean(getEnemy(run.battle?.enemyId ?? "")?.boss);
  return boss ? t("offerBoss") : t("offerReward");
}

/** A hint under the board when the player is stuck (spec 4.3 / plan 2 risk 8). */
export function stuckHint(state: BattleState, hooks: BattleHooksInput = {}): string | null {
  if (state.status !== "ongoing") return null;
  if (canMove(state.grid, freezeMask(state.grid.length, state.freezes))) return null;
  if (shouldOverload(state, hooks)) return t("stuckSurge");
  return hasPlayableSpell(state, hooks) ? t("stuckHint") : null;
}

export function resultView(run: RunState): { title: string; lines: string[] } {
  const relics = run.relics.map((id) => getRelic(id)).flatMap((r) => (r ? [`${r.icon}${r.name}`] : []));
  const relicLine = relics.length > 0 ? t("resultRelics", { relics: relics.join(" ") }) : t("resultNoRelics");
  if (run.phase === "victory") {
    return { title: t("resultVictory"), lines: [t("resultVictoryDetail"), relicLine] };
  }
  const enemy = getEnemy(run.battle?.enemyId ?? "");
  return {
    title: t("resultDefeat"),
    lines: [
      t("resultBattle", { n: run.battleIndex + 1, stage: stageLabel(run.battleIndex) }),
      enemy ? t("resultEnemy", { enemy: enemy.name }) : "",
      relicLine,
    ].filter((line) => line !== ""),
  };
}

/** One-line summary for the "Continue Adventure" button on the menu. */
export function continueSummary(run: RunState): string {
  return t("continueSummary", { n: run.battleIndex + 1, total: TOTAL_BATTLES, stage: stageLabel(run.battleIndex), hp: run.heroHp, max: run.heroMaxHp });
}

export const STUCK_BANNER_TEXT = t("stuckBanner");

/** Spells to highlight while the board is stuck but a spell can still help (overload would NOT fire). */
export function stuckSpells(state: BattleState, hooks: BattleHooksInput = {}): SpellId[] {
  if (state.status !== "ongoing") return [];
  if (canMove(state.grid, freezeMask(state.grid.length, state.freezes))) return [];
  if (shouldOverload(state, hooks)) return [];
  return playableSpells(state, hooks);
}
