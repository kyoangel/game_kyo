const CACHE_PREFIX = "math-merge-10-";
const CACHE_NAME = CACHE_PREFIX + "v2";
const LEGACY_CACHE = CACHE_PREFIX + "v1";
const ROOT = new URL(self.registration.scope);
const ENTRY = ROOT.href;
const INDEX = new URL("index.html", ROOT).href;
const SHELL_FILES = [
  "manifest.json", "manifest-en.json", "icons/icon.svg",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
];

function inScope(url) {
  return url.origin === ROOT.origin && url.pathname.startsWith(ROOT.pathname);
}

function appEntry(url) {
  return url.pathname === ROOT.pathname || url.origin + url.pathname === INDEX;
}

function entryAssets(html, base) {
  const tags = html.match(/<script\b[^>]*\bsrc=("[^"]+"|'[^']+')[^>]*>|<link\b[^>]*\brel=["'](?:stylesheet|modulepreload)["'][^>]*>/gi) ?? [];
  return tags.flatMap((tag) => {
    const path = tag.match(/\b(?:src|href)=["']([^"']+)["']/i)?.[1];
    if (!path) return [];
    const url = new URL(path, base);
    return inScope(url) ? [url.href] : [];
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(ENTRY, { cache: "reload" });
    if (!response.ok) throw new Error("Could not download the app shell");
    const assets = entryAssets(await response.clone().text(), ENTRY);
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...new Set([...SHELL_FILES.map((path) => new URL(path, ROOT).href), ...assets])]);
    await cache.put(ENTRY, response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    let needsRecovery = false;
    if (keys.includes(LEGACY_CACHE)) {
      const legacy = await caches.open(LEGACY_CACHE);
      const oldPage = await legacy.match(ENTRY) ?? await legacy.match(INDEX);
      const oldAssets = oldPage ? entryAssets(await oldPage.text(), ENTRY) : [];
      const fresh = await caches.open(CACHE_NAME);
      const obsolete = await Promise.all(oldAssets.map((url) => fresh.match(url)));
      needsRecovery = obsolete.some((file) => !file);
    }

    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();

    if (needsRecovery) {
      // V1 can serve a cached page whose old bundle has already disappeared.
      // Its inline registration still runs. Refresh those entry tabs once,
      // preserving their query strings so the new app can boot immediately.
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        const url = new URL(client.url);
        if (inScope(url) && appEntry(url)) {
          // Navigation can finish only after activation, so do not await it here.
          void client.navigate(client.url).catch(() => {});
        }
      }
    }
  })());
});

async function navigate(request, key, url) {
  const cache = await caches.open(CACHE_NAME);
  let response;
  try {
    response = await fetch(request, { cache: "no-cache" });
    if (response.ok) {
      // Keep the previous working offline shell if a new asset fails to download.
      if (key === ENTRY) {
        try {
          const assets = entryAssets(await response.clone().text(), url);
          const missing = await Promise.all(assets.map(async (asset) => await cache.match(asset) ? [] : [asset]));
          const downloads = missing.flat();
          if (downloads.length) await cache.addAll(downloads);
          await cache.put(ENTRY, response.clone());
        } catch {
          // The successful navigation can still use the network.
        }
      } else {
        try { await cache.put(key, response.clone()); } catch { /* Cache unavailable. */ }
      }
      return response;
    }
  } catch {
    // Offline or a failed connection.
  }
  return await cache.match(key) ?? response ?? Response.error();
}

async function asset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    try { await cache.put(request, response.clone()); } catch { /* Cache unavailable. */ }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || !inScope(url)) return;
  const html = request.mode === "navigate" || request.destination === "document" || url.pathname.endsWith(".html");
  if (html) event.respondWith(navigate(request, appEntry(url) ? ENTRY : request, url.href));
  else event.respondWith(asset(request));
});
