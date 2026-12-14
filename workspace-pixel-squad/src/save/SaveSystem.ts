import { readStored, removeStored, writeStored } from './storage';
import type { GameState } from '../types';

const KEY = (slot: 0 | 1 | 2) => `pixelSquad_save_${slot}`;

export interface SlotMeta {
  slot: 0 | 1 | 2;
  empty: boolean;
  unreadable?: boolean;
  chapterName?: string;
  squadSize?: number;
  savedAt?: number;
}

function inspectSlot(slot: 0 | 1 | 2) {
  return readStored(KEY(slot), (raw) => {
    const value = JSON.parse(raw) as Partial<GameState> | null;
    if (!value || value.slotId !== slot || !Array.isArray(value.squad) || !Array.isArray(value.pool)
      || !Array.isArray(value.stageProgress?.completedStageIds)) return null;
    return value as GameState;
  });
}

export function saveSlot(state: GameState): void {
  const prior = inspectSlot(state.slotId);
  if (prior.found && !prior.value) return;
  writeStored(KEY(state.slotId), JSON.stringify(state));
}

export function loadSlot(slot: 0 | 1 | 2): GameState | null {
  return inspectSlot(slot).value;
}

export function deleteSlot(slot: 0 | 1 | 2): void {
  removeStored(KEY(slot));
}

export function listSlots(): SlotMeta[] {
  return ([0, 1, 2] as const).map(slot => {
    const { value: state, found } = inspectSlot(slot);
    if (!state) return found ? { slot, empty: false, unreadable: true } : { slot, empty: true };
    return {
      slot,
      empty: false,
      chapterName: state.stageProgress.inChapterRun?.chapterId ?? '基地',
      squadSize: state.squad.length,
      savedAt: state.savedAt,
    };
  });
}
