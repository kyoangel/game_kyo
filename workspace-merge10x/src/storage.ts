const VERSION = 1;

export const storage = {
  getItem(key: string, valid: (value: string) => boolean = () => true): string | null {
    try {
      for (let version = VERSION; version >= 0; version--) {
        const raw = localStorage.getItem(version ? `${key}:v${version}` : key);
        if (raw !== null && valid(raw)) return raw;
      }
    } catch {
      // A blocked store behaves like an empty store.
    }
    return null;
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(`${key}:v${VERSION}`, value);
      localStorage.setItem(key, value); // Older builds and the lobby read the original key.
    } catch {
      // Storage failure should not stop the current game.
    }
  },
};

export function isNonNegativeNumber(raw: string): boolean {
  if (raw.trim() === "") return false;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0;
}

export function isBooleanString(raw: string): boolean {
  return raw === "true" || raw === "false";
}

export function readNonNegativeNumber(key: string): number {
  const raw = storage.getItem(key, isNonNegativeNumber);
  return raw === null ? 0 : Number(raw);
}

export function readBoolean(key: string): boolean {
  return storage.getItem(key, isBooleanString) === "true";
}

export function readBestScore(key: string): number {
  let best = 0;
  try {
    for (let version = VERSION; version >= 0; version--) {
      const raw = localStorage.getItem(version ? `${key}:v${version}` : key);
      if (raw !== null && isNonNegativeNumber(raw)) {
        best = Math.max(best, Number(raw));
      }
    }
  } catch {
    // A blocked store behaves like an empty store.
  }
  return best;
}

export function saveBestScore(key: string, score: number): number {
  const existing = readBestScore(key);
  if (!Number.isFinite(score) || score <= existing) return existing;
  storage.setItem(key, String(score));
  return score;
}
