import { describe, it, expect, beforeEach, vi } from "vitest";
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
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
  });
  return store;
}

describe("storage validation and best score safety", () => {
  beforeEach(() => {
    stubStorage();
  });

  it("falls back to original best score when :v1 is corrupt", () => {
    for (const corrupt of ["corrupt-nan", "", "   ", "-5", "Infinity", "NaN"]) {
      stubStorage({
        mathMerge10BestScore: "500",
        "mathMerge10BestScore:v1": corrupt,
      });
      expect(readBestScore("mathMerge10BestScore")).toBe(500);
    }
  });

  it("never overwrites an existing valid best score with a lower score", () => {
    const store = stubStorage({
      mathMerge10BestScore: "500",
      "mathMerge10BestScore:v1": "corrupt-nan",
    });

    expect(saveBestScore("mathMerge10BestScore", 10)).toBe(500);
    expect(store.get("mathMerge10BestScore")).toBe("500");
    expect(store.get("mathMerge10BestScore:v1")).toBe("corrupt-nan");

    expect(saveBestScore("mathMerge10BestScore", 600)).toBe(600);
    expect(store.get("mathMerge10BestScore")).toBe("600");
    expect(store.get("mathMerge10BestScore:v1")).toBe("600");
  });

  it("preserves a higher original best score when :v1 has a lower valid score", () => {
    const store = stubStorage({
      mathMerge10BestScore: "500",
      "mathMerge10BestScore:v1": "100",
    });

    expect(readBestScore("mathMerge10BestScore")).toBe(500);
    expect(saveBestScore("mathMerge10BestScore", 250)).toBe(500);
    expect(store.get("mathMerge10BestScore")).toBe("500");
  });

  it("validates non-negative numbers and falls back to original key", () => {
    stubStorage({
      mathMerge10PlayCount: "7",
      "mathMerge10PlayCount:v1": "not-a-number",
    });
    expect(readNonNegativeNumber("mathMerge10PlayCount")).toBe(7);
  });

  it("validates booleans and falls back to original key", () => {
    stubStorage({
      mathMerge10Muted: "true",
      "mathMerge10Muted:v1": "corrupt-bool",
    });
    expect(readBoolean("mathMerge10Muted")).toBe(true);

    stubStorage({
      mathMerge10Muted: "true",
      "mathMerge10Muted:v1": "false",
    });
    expect(readBoolean("mathMerge10Muted")).toBe(false);
  });
});
