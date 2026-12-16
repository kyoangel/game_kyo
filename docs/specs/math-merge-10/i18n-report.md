# Math Merge 10: English and Traditional Chinese (0.2.0)

Every text in the game comes from `workspace/src/i18n/en.ts` and `zh-TW.ts` (257 entries each). A missing key fails type checking. The choice follows the other games:
`?lang=` (saved as `gk:lang`), then `gk:lang`, then the browser (`zh*` is Chinese, the rest English). Rules, numbers, saves, storage keys and App Store product ids are unchanged.

- Chinese wording is unchanged, except that leftover English (Score, Best, Game Over, power-up names, COMBO, Boss) is now Chinese.
- The web app manifest has an English version (`manifest-en.json`); the page picks one by language.
- The old service worker served the first cached page forever, so returning players would not have seen updates. The new one asks the network first, keeps offline play, refreshes
  a page left over from the old worker once, and deletes only caches named `math-merge-10-*`.
- `public/privacy.html` is still Chinese only and was not edited.

Merge10x and Pixel Squad were taken off games.kymistudio.tw in the same release. Their source stays in `workspace-merge10x/` and `workspace-pixel-squad/`; CI still tests them.
Saves stay in players' browsers.

Independent verification: [1](i18n-verify-1.md), [2](i18n-verify-2.md), [3](i18n-verify-3.md). Screenshots: `shots/i18n-*.png`.

Deployed 2026-12-17 as kymistudio/games `2121c73` and `eacafc9`. Checked live: both languages, a returning player with the old service worker and a saved best score, offline start.
Cloudflare Pages kept serving cached copies of the two removed games (up to 7 days), so `public/_redirects` in the deploy repo sends their addresses to the 404 page.
It can be deleted after 2026-12-24. `shots/i18n-live-phone.png` was taken before that fix: its two right-hand panels show the cached copies.
