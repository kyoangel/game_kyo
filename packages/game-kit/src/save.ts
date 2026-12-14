import type { PlatformStorage } from '@gf/platform';

export class SaveData {
  private readonly storage: PlatformStorage;
  private readonly slug: string;
  private readonly version: number;

  constructor(storage: PlatformStorage, slug: string, version = 0) {
    this.storage = storage;
    this.slug = slug;
    this.version = version;
  }

  private k(key: string, version: number): string {
    return version ? `${this.slug}:v${version}:${key}` : `${this.slug}:${key}`;
  }

  private async read<T>(key: string, fallback: T, parse: (raw: string) => T | undefined): Promise<T> {
    for (let v = this.version; v >= 0; v--) {
      try {
        const raw = await this.storage.get(this.k(key, v));
        if (raw === null) continue;
        const value = parse(raw);
        if (value !== undefined) return value;
      } catch {
        // Check earlier saves before using the default. Reads never modify storage.
      }
    }
    return fallback;
  }

  private async write(key: string, value: string): Promise<void> {
    await this.storage.set(this.k(key, this.version), value);
    // Keep the original key readable by existing builds and integrations.
    if (this.version > 0) await this.storage.set(this.k(key, 0), value);
  }

  getNumber(key: string, fallback: number, valid: (value: number) => boolean = Number.isFinite): Promise<number> {
    return this.read(key, fallback, (raw) => {
      const n = Number(raw);
      return raw.trim() !== '' && Number.isFinite(n) && valid(n) ? n : undefined;
    });
  }

  setNumber(key: string, value: number): Promise<void> {
    return this.write(key, String(value));
  }

  getJSON<T>(key: string, fallback: T): Promise<T> {
    return this.read(key, fallback, (raw) => JSON.parse(raw) as T);
  }

  setJSON(key: string, value: unknown): Promise<void> {
    return this.write(key, JSON.stringify(value));
  }
}
