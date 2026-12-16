import { en, type MessageKey } from "./en";
import { zhTW } from "./zh-TW";
import { chooseLanguage } from "./locale";

export const language = chooseLanguage(
  globalThis.location?.search ?? "",
  globalThis.navigator?.language ?? "",
  () => localStorage,
);

const messages = language === "zh-TW" ? zhTW : en;

export function t(key: MessageKey, slots: Record<string, string | number> = {}): string {
  return messages[key].replace(/\{(\w+)\}/g, (match, name: string) => String(slots[name] ?? match));
}

export function formatNumber(value: number, groupInChinese = false): string {
  if (language === "en") {
    return value.toLocaleString("en-US", { maximumSignificantDigits: 21 });
  }
  return groupInChinese ? value.toLocaleString() : String(value);
}

export function localizePage(): void {
  document.documentElement.lang = language;
  document.title = t("documentTitle");

  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
  manifest.href = manifest.dataset.base + (language === "en" ? "manifest-en.json" : "manifest.json");

  for (const [binding, attribute] of [
    ["data-i18n", null],
    ["data-i18n-aria-label", "aria-label"],
    ["data-i18n-content", "content"],
  ] as const) {
    document.querySelectorAll(`[${binding}]`).forEach((el) => {
      const text = t(el.getAttribute(binding) as MessageKey);
      if (attribute === null) el.textContent = text;
      else el.setAttribute(attribute, text);
    });
  }
}
