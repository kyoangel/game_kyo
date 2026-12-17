import { sanitizeMeta, type MetaSave, type RunSummary } from './sim.ts';

export function formatRunTime(activeSeconds: number): string {
  const seconds = Math.floor(activeSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export async function saveRunRewards(
  summary: Pick<RunSummary, 'won' | 'loop' | 'shardsEarned'>,
  read: () => Promise<unknown>,
  write: (next: MetaSave) => Promise<void>,
): Promise<void> {
  let snapshot: MetaSave | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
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
      return;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
}
