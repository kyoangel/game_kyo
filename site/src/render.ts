import { analyticsHead } from './analytics.ts';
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
  /** Cache-busting token appended as ?v= to static/site.css (content hash, set by scripts/build-site.ts). */
  assetVersion?: string;
}

/** URL folder a game is published under (defaults to its slug). */
export function publicPath(slug: string, opts: Pick<RenderOptions, 'publicPaths'>): string {
  return opts.publicPaths?.[slug] ?? slug;
}

export const BRAND_URL = 'https://kymistudio.tw/';

const LANGS = ['en', 'zh-TW'] as const;

const UI: Record<string, Record<string, string>> = {
  tagline: { en: 'Free mini games — play instantly in your browser', 'zh-TW': '免費小遊戲，打開瀏覽器就能玩' },
  games: { en: 'GAMES', 'zh-TW': 'GAMES' },
  best: { en: 'Best', 'zh-TW': '最高分' },
  bestTime: { en: 'Best time', 'zh-TW': '最佳時間' },
  howTo: { en: 'How to play', 'zh-TW': '玩法' },
  back: { en: '← All games', 'zh-TW': '← 回遊戲大廳' },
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
  "document.querySelectorAll('[data-slug]').forEach(function(c){var v=null;" +
"try{v=localStorage.getItem('gk:'+c.getAttribute('data-slug')+':'+(c.getAttribute('data-best')||'best'))}catch(e){}" +
  "if(v&&c.getAttribute('data-best')==='bestTime'){var n=Math.max(0,Math.floor(Number(v)));v=Math.floor(n/60)+':'+('0'+n%60).slice(-2);}" +
  "if(v){var el=c.querySelector('.best');el.hidden=false;el.querySelector('b').textContent=v;}});";

const LOBBY_NAV = `<nav class="site-nav" aria-label="主要導覽">
  <div class="site-nav__inner">
    <a class="site-nav__brand" href="https://kymistudio.tw/">KYMI STUDIO</a>
    <ul class="site-nav__links" id="nav-menu">
      <li><a class="site-nav__link" href="https://blog.kymistudio.tw/">BLOG</a></li>
      <li><a class="site-nav__link is-active" href="https://games.kymistudio.tw/" aria-current="page">GAMES</a></li>
      <li><a class="site-nav__link" href="https://kymistudio.tw/apps.html">APP 下載</a></li>
      <li><a class="site-nav__link" href="https://kymistudio.tw/works.html">相關作品</a></li>
      <li><a class="site-nav__link" href="https://kymistudio.tw/about.html">關於我們</a></li>
    </ul>
    <a class="site-nav__search-btn" href="https://kymistudio.tw/search/?from=games" aria-label="搜尋">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.5"/>
        <line x1="16.2" y1="16.2" x2="21" y2="21" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    </a>
    <button class="site-nav__hamburger" aria-label="開啟選單" aria-expanded="false" aria-controls="nav-menu">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <line x1="2" y1="6"  x2="20" y2="6"  stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="2" y1="11" x2="20" y2="11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        <line x1="2" y1="16" x2="20" y2="16" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
    </button>
  </div>
</nav>`;

const NAV_SCRIPT = `(function () {
    var hamburger = document.querySelector('.site-nav__hamburger');
    var navMenu = document.querySelector('.site-nav__links');

    if (hamburger && navMenu) {
      hamburger.addEventListener('click', function () {
        var open = navMenu.classList.toggle('is-open');
        hamburger.setAttribute('aria-expanded', open);
      });
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.site-nav')) {
          navMenu.classList.remove('is-open');
          hamburger.setAttribute('aria-expanded', 'false');
        }
      });
    }
  })();
document.querySelectorAll('.js-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });`;

function lobbyFooter() {
  return `<footer class="footer">
  <p class="footer__brand">KYMI STUDIO</p>
  <nav class="footer__links" aria-label="站點連結"><a href="https://kymistudio.tw/">主站</a><a href="https://blog.kymistudio.tw/">BLOG</a><a href="https://games.kymistudio.tw/">GAMES</a></nav>
  <div class="footer__contact"><a class="footer__contact-label" href="mailto:hello@kymistudio.tw">hello@kymistudio.tw</a></div>
  <p class="footer__copyright">© <span class="js-year">${new Date().getFullYear()}</span> KYMI STUDIO 趣味工作室. All rights reserved.</p>
</footer>`;
}

function shell(o: { siteName: string; title: string; description: string; canonical: string; root: string; body: string; script?: string; pageClass?: string; icon?: string; lobby?: boolean; assetVersion?: string }): string {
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
<link rel="stylesheet" href="${o.root}static/site.css${o.assetVersion ? `?v=${encodeURIComponent(o.assetVersion)}` : ''}">
${analyticsHead(o.root)}
<script>${LANG_BOOT}</script>
</head>
<body>
${o.lobby ? LOBBY_NAV : ''}
${o.body}
${o.lobby ? lobbyFooter() : ''}
<script>${LANG_TOGGLE}${o.script ?? ''}${o.lobby ? NAV_SCRIPT : ''}</script>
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
  return `<a class="card" data-ga-event="game_click" data-ga-name="${escapeHtml(pick(g.title, 'zh-TW'))}" href="./${path}/" data-slug="${g.slug}" data-path="${path}" data-best="${timed ? 'bestTime' : 'best'}">
<img src="./${path}/game/${escapeHtml(g.cover)}" alt="" loading="lazy" width="320" height="180">
<h2>${bilingual(g.title)}</h2>
${altName(g.title)}
<p>${bilingual(g.description)}</p>
<p class="best" hidden>${bilingual(timed ? UI.bestTime! : UI.best!)}: <b></b></p>
</a>`;
}

function legacyCard(g: LegacyGame): string {
  return `<a class="card legacy" data-ga-event="game_click" data-ga-name="${escapeHtml(pick(g.title, 'zh-TW'))}" href="${escapeHtml(g.href)}">
<div class="icon">${escapeHtml(g.icon)}</div>
<h2>${bilingual(g.title)}</h2>
${altName(g.title)}
<p>${bilingual(g.description)}</p>
</a>`;
}

export function buildSearchIndex(games: GameManifest[], legacy: LegacyGame[], opts: RenderOptions, updatedAt: string) {
  const entries = [
    ...games.map((g) => ({ ...g, href: `./${publicPath(g.slug, opts)}/` })),
    ...legacy.map((g) => ({ ...g, tags: [] })),
  ];
  return {
    items: entries.map((g) => {
      const zh = pick(g.title, 'zh-TW');
      const en = pick(g.title, 'en');
      return {
        type: 'game' as const,
        title: zh.includes(en) ? zh : `${zh} ${en}`,
        description: pick(g.description, 'zh-TW'),
        url: new URL(g.href, opts.siteUrl).href,
        tags: [...new Set([...g.tags, en])],
        updatedAt,
      };
    }),
  };
}

export function renderLobby(games: GameManifest[], legacy: LegacyGame[], opts: RenderOptions): string {
  const body = `<header class="lobby-head">
<div class="lang-switch"><button data-set-lang="en">EN</button><button data-set-lang="zh-TW">繁中</button></div>
<h1>${bilingual(UI.games!)}</h1><p class="tagline">${bilingual(UI.tagline!)}</p>
</header>
<main class="grid">
${games.map((g) => gameCard(g, opts)).join('\n')}
${legacy.map(legacyCard).join('\n')}
</main>
<p class="lobby-support"><a class="support" data-sponsor-location="games_lobby" href="${SUPPORT_URL}" target="_blank" rel="noopener">${bilingual(UI.support!)}</a></p>`;
  return shell({
    assetVersion: opts.assetVersion,
    siteName: opts.siteName,
    title: `GAMES · ${opts.siteName}`,
    description: pick(UI.tagline!, 'en'),
    canonical: opts.siteUrl,
    root: './',
    body,
    script: LOBBY_SCRIPT,
    lobby: true,
  });
}

/** `assets.favicon`: file name of a favicon inside the game build (e.g. favicon.svg), used for the page's browser tab. */
export function renderGamePage(game: GameManifest, opts: RenderOptions, assets: { favicon?: string } = {}): string {
  const body = `<header class="game-header"><a class="back" href="../" aria-label="${escapeHtml(UI.back!.en!)}">${bilingual(UI.back!)}</a><h1 class="sr-only">${bilingual(game.title)}</h1></header>
<div class="frame ${game.orientation}"><iframe src="./game/index.html?v=${encodeURIComponent(game.version)}" title="${escapeHtml(game.title.en)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>
<section class="about"><p>${bilingual(game.description)}</p><h2>${bilingual(UI.howTo!)}</h2><p>${bilingual(game.instructions)}</p></section>`;
  return shell({
    assetVersion: opts.assetVersion,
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
