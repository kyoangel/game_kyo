import { parseRun, RUN_SAVE_KEY } from "./adventure/save";

const VERSION = 1;

function readItem(key: string, valid: (value: string) => boolean): string | null {
  try {
    for (let version = VERSION; version >= 0; version--) {
      const raw = localStorage.getItem(version ? `${key}:v${version}` : key);
      if (raw !== null && valid(raw)) return raw;
    }
  } catch {
    // A blocked store behaves like an empty store.
  }
  return null;
}

function canReplaceOriginal(key: string): boolean {
  if (key !== RUN_SAVE_KEY) return true;
  const original = localStorage.getItem(key);
  return original === null || parseRun(original) !== null;
}

export const storage = {
  readItem,
  getItem(key: string): string | null {
    return readItem(key, () => true);
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(`${key}:v${VERSION}`, value);
      // Keep the original key readable by older builds and the lobby.
      if (canReplaceOriginal(key)) localStorage.setItem(key, value);
    } catch {
      // The game remains playable when storage is blocked or full.
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(`${key}:v${VERSION}`);
      if (canReplaceOriginal(key)) localStorage.removeItem(key);
    } catch {
      // Nothing else to clear.
    }
  },
};

export function readObject(key: string): Record<string, unknown> {
  let result: Record<string, unknown> = {};
  readItem(key, (raw) => {
    try {
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== "object" || Array.isArray(value)) return false;
      result = value as Record<string, unknown>;
      return true;
    } catch {
      return false;
    }
  });
  return result;
}
