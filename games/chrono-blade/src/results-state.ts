import { sanitizeMeta, UPGRADE_COSTS, UPGRADE_KEYS, WEAPONS, type MetaSave, type RunSummary } from './sim.ts';

export function formatRunTime(activeSeconds: number): string {
  const seconds = Math.floor(activeSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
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
  summary: Pick<RunSummary, 'won' | 'loop' | 'shardsEarned'>,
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
