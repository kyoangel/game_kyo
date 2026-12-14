import { describe, it, expect, beforeEach, vi } from "vitest";
import { AudioEngine } from "../../src/audio";
import {
  readBestScore,
  saveBestScore,
  readNonNegativeNumber,
  readBoolean,
} from "../../src/storage";

function stubStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  vi.stubGlobal("localStorage", {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
  });
  return store;
}

describe("merge10x storage validation and best score safety", () => {
  beforeEach(() => {
    stubStorage();
  });

  it("falls back to original best score for 4x4 and 5x5 when :v1 is corrupt", () => {
    for (const key of ["merge10xBestScore4", "merge10xBestScore5"]) {
      for (const corrupt of ["corrupt-nan", "", "   ", "-10", "Infinity", "NaN"]) {
        stubStorage({
          [key]: "500",
          [`${key}:v1`]: corrupt,
        });
        expect(readBestScore(key)).toBe(500);
      }
    }
  });

  it("never overwrites an existing valid best score with a lower score", () => {
    for (const key of ["merge10xBestScore4", "merge10xBestScore5"]) {
      const store = stubStorage({
        [key]: "500",
        [`${key}:v1`]: "corrupt-nan",
      });

      expect(saveBestScore(key, 10)).toBe(500);
      expect(store.get(key)).toBe("500");
      expect(store.get(`${key}:v1`)).toBe("corrupt-nan");

      expect(saveBestScore(key, 600)).toBe(600);
      expect(store.get(key)).toBe("600");
      expect(store.get(`${key}:v1`)).toBe("600");
    }
  });

  it("preserves a higher original best score when :v1 holds a lower valid score", () => {
    const store = stubStorage({
      merge10xBestScore4: "500",
      "merge10xBestScore4:v1": "120",
    });

    expect(readBestScore("merge10xBestScore4")).toBe(500);
    expect(saveBestScore("merge10xBestScore4", 200)).toBe(500);
    expect(store.get("merge10xBestScore4")).toBe("500");
  });

  it("validates non-negative numbers and falls back to original key", () => {
    stubStorage({
      merge10xPlayCount: "12",
      "merge10xPlayCount:v1": "corrupt",
    });
    expect(readNonNegativeNumber("merge10xPlayCount")).toBe(12);
  });

  it("falls back to valid original mute flag when :v1 is corrupt", () => {
    stubStorage({
      mathMerge10Muted: "true",
      "mathMerge10Muted:v1": "corrupt-bool",
    });
    expect(readBoolean("mathMerge10Muted")).toBe(true);
    expect(new AudioEngine().isMuted).toBe(true);

    stubStorage({
      mathMerge10Muted: "true",
      "mathMerge10Muted:v1": "false",
    });
    expect(new AudioEngine().isMuted).toBe(false);
  });
});
