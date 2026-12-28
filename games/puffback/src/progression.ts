import type { Kit } from '@gf/game-kit';

export const SKINS = [
  { id: 'sunny', price: 0, colors: ['#FFE38C', '#FFC23D', '#F2A417'] },
  { id: 'mint', price: 15, colors: ['#CBFFDB', '#65D6A2', '#259776'] },
  { id: 'berry', price: 40, colors: ['#FFE0EF', '#F18DB7', '#C95085'] },
  { id: 'lilac', price: 80, colors: ['#EEE4FF', '#B4A2EF', '#7857CE'] },
] as const;
export type Skin = typeof SKINS[number];
export type SkinId = Skin['id'];
export const DAILY_FEATHERS = 10;

export function runFeathers(seconds: number, bosses: number, gemValue: number): number {
  return Math.max(1, Math.floor(seconds / 10) + bosses * 20 + Math.floor(gemValue / 20));
}

interface Profile {
  feathers: number;
  owned: SkinId[];
  equipped: SkinId;
  dailyDay: number;
  runCredits: Record<string, number>;
}

type Save = Pick<Kit['save'], 'getNumber' | 'setJSON'> & {
  getJSON(key: string, fallback: null): Promise<unknown>;
};
const KEY = 'featherProgress';
const whole = (value: unknown): number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;

const JOURNAL_KEY = 'gk:puffback:run-journal';
type JournalStorage = Pick<Storage, 'getItem' | 'setItem'>;
type Checkpoint = [runId: string, amount: number];

function localJournalStorage(): JournalStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

class RunJournal {
  private memory: Checkpoint[] = [];
  private storage?: JournalStorage;

  constructor(storage: JournalStorage | undefined) {
    this.storage = storage;
  }

  read(): Checkpoint[] {
    if (!this.storage) return this.memory;
    let saved: string | null;
    try {
      saved = this.storage.getItem(JOURNAL_KEY);
    } catch {
      this.storage = undefined;
      return this.memory;
    }
    try {
      const raw: unknown = JSON.parse(saved ?? '[]');
      this.memory = Array.isArray(raw) ? raw.filter((item): item is Checkpoint =>
        Array.isArray(item) && typeof item[0] === 'string' && whole(item[1]) > 0) : [];
    } catch {
      this.memory = [];
    }
    return this.memory;
  }

  stage(id: string, amount: number): void {
    const entries = this.read();
    const current = entries.find(([key]) => key === id);
    if (current && current[1] >= amount) return;
    this.write([...entries.filter(([key]) => key !== id), [id, amount]]);
  }

  confirm(checkpoints: readonly Checkpoint[]): void {
    const confirmed = new Map(checkpoints);
    this.write(this.read().filter(([id, amount]) => amount > (confirmed.get(id) ?? 0)));
  }

  private write(entries: Checkpoint[]): void {
    this.memory = entries;
    try {
      this.storage?.setItem(JOURNAL_KEY, JSON.stringify(entries));
    } catch {
      this.storage = undefined;
    }
  }
}

export class Progression {
  private profile: Profile = { feathers: 0, owned: ['sunny'], equipped: 'sunny', dailyDay: 0, runCredits: {} };
  private pending: Promise<unknown>;
  private readonly save: Save;
  private readonly journal: RunJournal;
  private dirty = false;

  constructor(save: Save, storage = localJournalStorage()) {
    this.save = save;
    this.journal = new RunJournal(storage);
    const recovery = this.journal.read();
    this.pending = Promise.all([
      save.getJSON(KEY, null),
      save.getNumber('dailyLaunchDay', 0, Number.isSafeInteger),
    ]).then(([raw, legacyDay]) => {
      const data = raw !== null && typeof raw === 'object' ? raw as Partial<Profile> : null;
      const owned = SKINS.filter(({ id }) => id === 'sunny' || (Array.isArray(data?.owned) && data.owned.includes(id))).map(({ id }) => id);
      this.profile = {
        feathers: whole(data?.feathers),
        owned,
        equipped: data?.equipped && owned.includes(data.equipped) ? data.equipped : 'sunny',
        dailyDay: Math.max(whole(data?.dailyDay), legacyDay),
        runCredits: Object.fromEntries(recovery.map(([id]) => [id, whole(data?.runCredits?.[id])])),
      };
    });
    if (recovery.length) void this.applyCheckpoints(recovery, true);
  }

  get state(): Readonly<Profile> { return this.profile; }

  get settled(): Promise<unknown> { return this.pending; }

  private update<T>(change: (profile: Profile) => T, onSaved?: () => void): Promise<T> {
    const result = this.pending.then(async () => {
      const next = { ...this.profile, owned: [...this.profile.owned], runCredits: { ...this.profile.runCredits } };
      const value = change(next);
      if (value) {
        this.profile = next;
        this.dirty = true;
      }
      if (this.dirty) {
        try {
          await this.save.setJSON(KEY, this.profile);
          this.dirty = false;
        } catch (error) {
          // The journal retains unsettled checkpoints for the next attempt.
          console.warn('PUFFBACK could not save Feathers', error);
        }
      }
      if (!this.dirty) onSaved?.();
      return value;
    });
    this.pending = result;
    return result;
  }

  stageRun(id: string, amount: number): void {
    this.journal.stage(id, amount);
  }

  settleRun(id: string, amount: number, finished = false): Promise<number> {
    this.stageRun(id, amount);
    return this.applyCheckpoints([[id, amount]], finished).then(() => amount);
  }

  private applyCheckpoints(checkpoints: readonly Checkpoint[], finished: boolean): Promise<number> {
    return this.update((profile) => {
      const pendingIds = new Set([...this.journal.read(), ...checkpoints].map(([id]) => id));
      profile.runCredits = Object.fromEntries(Object.entries(profile.runCredits).filter(([id]) => pendingIds.has(id)));
      let credited = 0;
      for (const [id, amount] of checkpoints) {
        const increase = amount - whole(profile.runCredits[id]);
        if (increase <= 0) continue;
        profile.runCredits[id] = amount;
        credited += increase;
      }
      profile.feathers += credited;
      return credited;
    }, finished ? () => this.journal.confirm(checkpoints) : undefined);
  }

  daily(day: number): Promise<number> {
    return this.update((profile) => {
      if (profile.dailyDay >= day) return 0;
      profile.dailyDay = day;
      profile.feathers += DAILY_FEATHERS;
      return DAILY_FEATHERS;
    });
  }

  equip(id: SkinId): Promise<boolean> {
    return this.update((profile) => {
      if (profile.equipped === id) return false;
      const owned = profile.owned.includes(id);
      const price = SKINS.find((skin) => skin.id === id)!.price;
      if (!owned && profile.feathers < price) return false;
      if (!owned) {
        profile.feathers -= price;
        profile.owned.push(id);
      }
      profile.equipped = id;
      return true;
    });
  }
}
