const VERSION = 1;

function* keys(key: string): Iterable<string> {
  for (let version = VERSION; version > 0; version--) yield `${key}:v${version}`;
  yield key;
}

export function readStored<T>(key: string, parse: (raw: string) => T | null): { value: T | null; found: boolean } {
  let found = false;
  for (const candidate of keys(key)) {
    try {
      const raw = localStorage.getItem(candidate);
      if (raw === null) continue;
      found = true;
      const value = parse(raw);
      if (value !== null) return { value, found };
    } catch {
      // A rejected read or parse still permits checking the older copy.
    }
  }
  return { value: null, found };
}

export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(`${key}:v${VERSION}`, value);
    localStorage.setItem(key, value); // The lobby and older builds read the original key.
  } catch {
    // Gameplay can continue in this session.
  }
}

export function removeStored(key: string): void {
  try {
    for (const candidate of keys(key)) localStorage.removeItem(candidate);
  } catch {
    // A blocked store cannot be changed.
  }
}
