import { nextDdaStep } from './difficulty.ts';
import { sanitizeMeta, UPGRADE_COSTS, UPGRADE_KEYS, WEAPONS, type MetaSave, type RunSummary } from './sim.ts';

export function formatRunTime(activeSeconds: number): string {
  const seconds = Math.floor(activeSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatSkillLine(template: string, summary: Pick<RunSummary, 'parries' | 'armorBreaks' | 'longestNoHitSeconds'>): string {
  return template
    .replace('{parries}', String(summary.parries))
    .replace('{breaks}', String(summary.armorBreaks))
    .replace('{seconds}', String(Math.floor(summary.longestNoHitSeconds)));
}

export function formatCounterLine(template: string, summary: Pick<RunSummary, 'counterWindows' | 'counterConsumed' | 'bossStuns' | 'shockwaves'>): string {
  return template.replace('{used}', String(summary.counterConsumed)).replace('{opened}', String(summary.counterWindows))
    .replace('{stuns}', String(summary.bossStuns)).replace('{waves}', String(summary.shockwaves));
}

export function lossProgress(summary: Pick<RunSummary, 'reason' | 'bossHpPct' | 'killsToGate'>) {
  if (summary.reason === 'victory') return undefined;
  if (summary.bossHpPct !== undefined) {
    const value = Math.round(summary.bossHpPct);
    const nearMissKey = value >= 10 ? undefined
      : summary.reason === 'timeUp' ? 'resultsNearMissTimeUp' : 'resultsNearMissDefeat';
    return { key: 'resultsBossHpLeft', value, nearMissKey };
  }
  if (summary.killsToGate !== undefined) return { key: 'resultsKillsToGate', value: summary.killsToGate };
  return undefined;
}

export function nextCampUnlock(meta: MetaSave): { nameKey: string; shardsToGo: number } | undefined {
  let next: { nameKey: string; shardsToGo: number } | undefined;
  const consider = (nameKey: string, cost: number): void => {
    const shardsToGo = cost - meta.shards;
    if (shardsToGo > 0 && (!next || shardsToGo < next.shardsToGo)) next = { nameKey, shardsToGo };
  };
  for (const key of UPGRADE_KEYS) {
    const cost = UPGRADE_COSTS[meta.upgrades[key]];
    if (cost !== undefined) consider(`upg.${key}.name`, cost);
  }
  for (const weapon of WEAPONS) {
    if (!meta.unlockedWeapons.includes(weapon.id)) consider(`weapon.${weapon.id}.name`, weapon.unlockCost);
  }
  return next;
}

export async function saveRunRewards(
  summary: Pick<RunSummary, 'won' | 'loop' | 'shardsEarned' | 'tier' | 'reason' | 'activeSeconds' | 'kills' | 'quota' | 'reachedBoss' | 'hpRatio'>,
  read: () => Promise<unknown>,
  write: (next: MetaSave) => Promise<void>,
): Promise<MetaSave> {
  let snapshot: MetaSave | undefined;
  const save = async (): Promise<MetaSave> => {
    if (!snapshot) {
      const meta = sanitizeMeta(await read());
      const nextLoop = summary.loop + 1;
      snapshot = {
        ...meta,
        difficulty: summary.tier,
        ddaSteps: { ...meta.ddaSteps, [summary.tier]: nextDdaStep(meta.ddaSteps[summary.tier], summary) },
        clearedTiers: summary.won && !meta.clearedTiers.includes(summary.tier)
          ? [...meta.clearedTiers, summary.tier]
          : meta.clearedTiers,
        shards: meta.shards + summary.shardsEarned,
        highestLoop: summary.won ? Math.max(meta.highestLoop, nextLoop) : meta.highestLoop,
        selectedLoop: summary.won ? nextLoop : meta.selectedLoop,
      };
    }
    // A write can update one storage key before rejecting. Retry the original total.
    await write(snapshot);
    return snapshot;
  };
  try {
    return await save();
  } catch {
    return save();
  }
}
