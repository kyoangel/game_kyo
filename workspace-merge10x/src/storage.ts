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
