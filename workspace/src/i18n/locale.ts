export type Language = "en" | "zh-TW";

const LANGUAGE_KEY = "gk:lang";

function isLanguage(value: string | null): value is Language {
  return value === "en" || value === "zh-TW";
}

export function chooseLanguage(
  search: string,
  browserLanguage: string,
  getStorage: () => Pick<Storage, "getItem" | "setItem">,
): Language {
  const query = new URLSearchParams(search).get("lang");
  if (isLanguage(query)) {
    try {
      getStorage().setItem(LANGUAGE_KEY, query);
    } catch {
      // The query still applies when storage is unavailable.
    }
    return query;
  }

  try {
    const saved = getStorage().getItem(LANGUAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // Some browser settings block storage entirely.
  }
  return /^zh/i.test(browserLanguage) ? "zh-TW" : "en";
}
