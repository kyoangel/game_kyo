/** The slice of `Storage` the adventure code needs, so tests can inject an in-memory store. */
export interface KeyValueStore {
  readItem?(key: string, valid: (value: string) => boolean): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
