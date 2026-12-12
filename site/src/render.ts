import type { GameManifest } from '../../packages/game-kit/src/manifest.ts';
import { SUPPORT_URL } from '../../packages/platform/src/support.ts';

export interface LegacyGame {
  href: string;
  icon: string;
  title: Record<string, string>;
  description: Record<string, string>;
}

export interface RenderOptions {
  siteUrl: string;
  siteName: string;
  /** Published URL folder per game slug when it differs from the slug (e.g. dodge-drop → neon-rush). Storage keys keep the slug. */
  publicPaths?: Record<string, string>;
}

/** URL folder a game is published under (defaults to its slug). */
export function publicPath(slug: string, opts: Pick<RenderOptions, 'publicPaths'>): string {
  return opts.publicPaths?.[slug] ?? slug;
}

export const BRAND_URL = 'https://kymistudio.tw/';

const LANGS = ['en', 'zh-TW'] as const;

const UI: Record<string, Record<string, string>> = {
  tagline: { en: 'Free mini games — play instantly in your browser', 'zh-TW': '免費小遊戲，打開瀏覽器就能玩' },
  saveNote: { en: 'Progress is saved in your browser, per domain. Progress from the old site cannot be transferred.', 'zh-TW': '存檔保存在瀏覽器中，依網域區分，舊站進度無法轉移。' },
  mainSite: { en: 'KYMI STUDIO main site', 'zh-TW': 'KYMI STUDIO 官網' },
  games: { en: 'GAMES', 'zh-TW': 'GAMES' },
  all: { en: 'All', 'zh-TW': '全部' },
  best: { en: 'Best', 'zh-TW': '最高分' },
  bestTime: { en: 'Best time', 'zh-TW': '最佳時間' },
  howTo: { en: 'How to play', 'zh-TW': '玩法' },
  back: { en: '← All games', 'zh-TW': '← 所有遊戲' },
  support: { en: '☕ Support the developer', 'zh-TW': '☕ 支持作者' },
};

export { SUPPORT_URL };

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

function pick(map: Record<string, string>, lang: string): string {
  return map[lang] ?? map.en ?? '';
}

function bilingual(map: Record<string, string>): string {
  return LANGS.map((l) => `<span lang="${l}" data-l="${l}">${escapeHtml(pick(map, l))}</span>`).join('');
}

const LANG_BOOT =
  "(function(){var l;try{var q=new URLSearchParams(location.search).get('lang');if(q==='en'||q==='zh-TW')localStorage.setItem('gk:lang',q);l=localStorage.getItem('gk:lang')}catch(e){}" +
  "if(l!=='en'&&l!=='zh-TW'){l=/^zh/i.test(navigator.language)?'zh-TW':'en'}" +
  'document.documentElement.setAttribute(\'data-lang\',l);document.documentElement.lang=l;})();';

const LANG_TOGGLE =
  // Game links carry the chosen language (?lang=) so the choice survives sharing and any stale storage.
  "function gkLinks(l){document.querySelectorAll('a.card[data-slug]').forEach(function(a){a.href='./'+(a.getAttribute('data-path')||a.getAttribute('data-slug'))+'/?lang='+l;});}" +
  "gkLinks(document.documentElement.getAttribute('data-lang')||'en');" +
  "document.querySelectorAll('[data-set-lang]').forEach(function(b){b.addEventListener('click',function(){" +
  "var l=b.getAttribute('data-set-lang');document.documentElement.setAttribute('data-lang',l);document.documentElement.lang=l;gkLinks(l);" +
  "try{localStorage.setItem('gk:lang',l)}catch(e){}" +
  // The embedded game reads the language at boot: reload it so it follows the switch.
  "var f=document.querySelector('.frame iframe');if(f){try{f.contentWindow.location.reload()}catch(e){f.src=f.src}}});});";

const LOBBY_SCRIPT =
  "document.querySelectorAll('[data-filter]').forEach(function(b){b.addEventListener('click',function(){" +
  "var t=b.getAttribute('data-filter');document.querySelectorAll('.card').forEach(function(c){" +
  "var tags=(c.getAttribute('data-tags')||'').split(' ');c.hidden=t!=='*'&&tags.indexOf(t)<0;});});});" +
  "document.querySelectorAll('[data-slug]').forEach(function(c){var v=null;" +
"try{v=localStorage.getItem('gk:'+c.getAttribute('data-slug')+':'+(c.getAttribute('data-best')||'best'))}catch(e){}" +
  "if(v&&c.getAttribute('data-best')==='bestTime'){var n=Math.max(0,Math.floor(Number(v)));v=Math.floor(n/60)+':'+('0'+n%60).slice(-2);}" +
  "if(v){var el=c.querySelector('.best');el.hidden=false;el.querySelector('b').textContent=v;}});";

function shell(o: { siteName: string; title: string; description: string; canonical: string; root: string; body: string; script?: string; pageClass?: string; icon?: string; footerNote?: string }): string {
  const cls = o.pageClass ? ` class="${o.pageClass}"` : '';
  return `<!doctype html>
<html lang="en" data-lang="en"${cls}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#FAF7F1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Noto+Serif+TC:wght@400;500;600&family=Noto+Sans+TC:wght@300;400;500&display=swap" rel="stylesheet">
<meta property="og:site_name" content="${escapeHtml(o.siteName)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(o.title)}">
<meta property="og:description" content="${escapeHtml(o.description)}">
<meta property="og:url" content="${escapeHtml(o.canonical)}">
<link rel="manifest" href="${o.root}static/manifest.webmanifest">
<link rel="apple-touch-icon" href="${o.root}static/icon-180.png">
${o.icon ? `<link rel="icon" type="image/svg+xml" href="${escapeHtml(o.icon)}">\n` : ''}<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>${escapeHtml(o.title)}</title>
<meta name="description" content="${escapeHtml(o.description)}">
<link rel="canonical" href="${escapeHtml(o.canonical)}">
<link rel="stylesheet" href="${o.root}static/site.css">
<script>${LANG_BOOT}</script>
</head>
<body>
<div class="lang-switch"><button data-set-lang="en">EN</button><button data-set-lang="zh-TW">繁中</button></div>
${o.body}
<footer class="site-footer"><a class="support" href="${SUPPORT_URL}" target="_blank" rel="noopener">${bilingual(UI.support!)}</a>${o.footerNote ?? ''}<p class="brand-line"><a href="${BRAND_URL}">KYMI STUDIO</a></p></footer>
<script>${LANG_TOGGLE}${o.script ?? ''}</script>
</body>
</html>
`;
}

/** Secondary name line: the other language's title, so every card shows both the Chinese and the English name. */
function altName(title: Record<string, string>): string {
  const en = pick(title, 'en');
  const zh = pick(title, 'zh-TW');
  if (en === zh) return '';
  return `<p class="alt-name">${bilingual({ en: zh, 'zh-TW': en })}</p>`;
}

function gameCard(g: GameManifest, opts: RenderOptions): string {
  const timed = g.scoreFormat === 'time';
  const path = publicPath(g.slug, opts);
  return `<a class="card" href="./${path}/" data-slug="${g.slug}" data-path="${path}" data-best="${timed ? 'bestTime' : 'best'}" data-tags="${escapeHtml(g.tags.join(' '))}">
<img src="./${path}/game/${escapeHtml(g.cover)}" alt="" loading="lazy" width="320" height="180">
<h2>${bilingual(g.title)}</h2>
${altName(g.title)}
<p>${bilingual(g.description)}</p>
<p class="best" hidden>${bilingual(timed ? UI.bestTime! : UI.best!)}: <b></b></p>
</a>`;
}

function legacyCard(g: LegacyGame): string {
  return `<a class="card legacy" href="${escapeHtml(g.href)}" data-tags="">
<div class="icon">${escapeHtml(g.icon)}</div>
<h2>${bilingual(g.title)}</h2>
${altName(g.title)}
<p>${bilingual(g.description)}</p>
</a>`;
}

export function renderLobby(games: GameManifest[], legacy: LegacyGame[], opts: RenderOptions): string {
  const tags = [...new Set(games.flatMap((g) => g.tags))].sort();
  const filters = [`<button data-filter="*">${bilingual(UI.all!)}</button>`]
    .concat(tags.map((t) => `<button data-filter="${escapeHtml(t)}">${escapeHtml(t)}</button>`))
    .join('');
  const body = `<header class="lobby-head"><p class="brand"><a href="${BRAND_URL}">KYMI STUDIO</a></p><h1>${bilingual(UI.games!)}</h1><p class="tagline">${bilingual(UI.tagline!)}</p><p class="main-link"><a href="${BRAND_URL}">${bilingual(UI.mainSite!)} →</a></p></header>
<nav class="filters">${filters}</nav>
<main class="grid">
${games.map((g) => gameCard(g, opts)).join('\n')}
${legacy.map(legacyCard).join('\n')}
</main>`;
  return shell({
    siteName: opts.siteName,
    title: `GAMES · ${opts.siteName}`,
    description: pick(UI.tagline!, 'en'),
    canonical: opts.siteUrl,
    root: './',
    body,
    script: LOBBY_SCRIPT,
    footerNote: `<p class="save-note">${bilingual(UI.saveNote!)}</p>`,
  });
}

/** `assets.favicon`: file name of a favicon inside the game build (e.g. favicon.svg), used for the page's browser tab. */
export function renderGamePage(game: GameManifest, opts: RenderOptions, assets: { favicon?: string } = {}): string {
  const body = `<header class="game-header"><a class="back" href="../" aria-label="${escapeHtml(UI.back!.en!)}">${bilingual(UI.back!)}</a><h1 class="sr-only">${bilingual(game.title)}</h1></header>
<div class="frame ${game.orientation}"><iframe src="./game/index.html?v=${encodeURIComponent(game.version)}" title="${escapeHtml(game.title.en)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>
<section class="about"><p>${bilingual(game.description)}</p><h2>${bilingual(UI.howTo!)}</h2><p>${bilingual(game.instructions)}</p></section>`;
  return shell({
    siteName: opts.siteName,
    title: `${game.title.en} · ${opts.siteName}`,
    description: game.description.en,
    canonical: `${opts.siteUrl}${publicPath(game.slug, opts)}/`,
    root: '../',
    body,
    pageClass: 'game-page',
    icon: assets.favicon ? `./game/${assets.favicon}` : undefined,
  });
}
