import { vi } from "vitest";

// Keep the original wording assertions on Traditional Chinese.
vi.stubGlobal("navigator", { language: "zh-TW" });
