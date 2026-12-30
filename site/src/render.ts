import { analyticsHead } from './analytics.ts';
import type { GameManifest } from '../../packages/game-kit/src/manifest.ts';
import { bestKeyFor, type ScoreFormat } from '../../packages/game-kit/src/scoreFormat.ts';
import { SUPPORT_URL, SUPPORT_URL_ECPAY } from '../../packages/platform/src/support.ts';

export interface LegacyGame {
  href: string;
  icon: string;
  cover?: string;
  title: Record<string, string>;
  description: Record<string, string>;
  category: 'puzzle';
  tags: Tag[];
  recordKeys: string[];
}

type Category = 'action' | 'casualSim' | LegacyGame['category'];
type Tag = 'touch' | 'advanced' | 'endless' | 'bosses' | 'upgrades';

const CATEGORIES = {
  action: { en: 'Action', 'zh-TW': '動作' },
  casualSim: { en: 'Casual Simulation', 'zh-TW': '休閒模擬' },
  puzzle: { en: 'Puzzle', 'zh-TW': '益智' },
} satisfies Record<Category, Record<string, string>>;

const TAGS = {
  touch: { en: 'Touch', 'zh-TW': '支援觸控' },
  advanced: { en: 'Advanced', 'zh-TW': '進階版' },
  endless: { en: 'Endless mode', 'zh-TW': '無盡模式' },
  bosses: { en: 'Boss fights', 'zh-TW': '首領戰' },
  upgrades: { en: 'Upgrades', 'zh-TW': '可強化' },
} satisfies Record<Tag, Record<string, string>>;

/** Lobby copy, tags and section for native games; games not listed here go to Action. */
const NATIVE_GAMES: Record<string, { copy: Record<string, string>; tags: Tag[]; category?: 'action' | 'casualSim' }> = {
  'dodge-drop': {
    copy: { en: 'Dodge falling storm clouds and skim past them to earn shields.', 'zh-TW': '閃開落下的雷雲，用擦邊閃避賺取護盾。' },
    tags: ['endless'],
  },
  'neon-rush-stages': {
    copy: { en: 'Pilot your plane through three stages and outlast each storm boss.', 'zh-TW': '駕駛小飛機闖過三關，撐過每一場風暴首領戰。' },
    tags: ['advanced', 'bosses'],
  },
  'chrono-blade': {
    copy: { en: 'Cleave through hordes, choose a blessing and parry the Demon Lord’s fireballs.', 'zh-TW': '橫掃怪物群、挑選祝福，用衝刺斬彈回魔王的火球。' },
    tags: ['bosses', 'upgrades'],
  },
  'chrono-rush': {
    copy: { en: 'Hunt monsters for seconds, spend them on upgrades and beat the boss before zero.', 'zh-TW': '打怪搶秒數，用秒數買強化，趕在歸零前擊敗魔王。' },
    tags: ['bosses', 'upgrades'],
  },
  puffback: {
    copy: { en: 'Bat enemies back on the beat and roll them into a giant wrecking ball.', 'zh-TW': '跟著節拍把敵人打回去，將牠們捲成巨大的破壞球。' },
    tags: ['bosses'],
  },
  'harbor-handoff': {
    copy: { en: 'Slide the one gangway between three docks and board crowds before their ferries leave.', 'zh-TW': '在三座碼頭間移動唯一的登船橋，趕在渡輪開走前讓乘客上船。' },
    tags: ['upgrades'],
    category: 'casualSim',
  },
};

const RECOMMENDED = 'dodge-drop';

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
  bestProgress: { en: 'Best progress', 'zh-TW': '最佳進度' },
  startHere: { en: 'Start here', 'zh-TW': '新手先玩這款' },
  howTo: { en: 'How to play', 'zh-TW': '玩法' },
  back: { en: '← All games', 'zh-TW': '← 回遊戲大廳' },
  support: { en: '🧋 Buy us a bubble tea (NT$100)', 'zh-TW': '🧋 請工作室喝杯珍奶 NT$100' },
  supportEcpay: { en: 'Custom amount (ECPay)', 'zh-TW': '綠界自訂金額' },
};

export { SUPPORT_URL, SUPPORT_URL_ECPAY };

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
  "function gkLinks(l){document.querySelectorAll('a.card').forEach(function(a){a.href=a.getAttribute('href').split('?')[0]+'?lang='+l;});}" +
  "gkLinks(document.documentElement.getAttribute('data-lang')||'en');" +
  "document.querySelectorAll('[data-set-lang]').forEach(function(b){b.addEventListener('click',function(){" +
  "var l=b.getAttribute('data-set-lang');document.documentElement.setAttribute('data-lang',l);document.documentElement.lang=l;gkLinks(l);" +
  "try{localStorage.setItem('gk:lang',l)}catch(e){}" +
  // The embedded game reads the language at boot: reload it so it follows the switch.
  "var f=document.querySelector('.frame iframe');if(f){try{f.contentWindow.location.reload()}catch(e){f.src=f.src}}});});";

const LOBBY_SCRIPT = `
  document.querySelectorAll('.best[data-record-keys]').forEach(function (record) {
    var format = record.dataset.recordFormat;
    var values = JSON.parse(record.dataset.recordKeys).map(function (key) {
      try {
        var raw = localStorage.getItem(key);
        var value = Number(raw);
        return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
      } catch (_) { return 0; }
    });
    var n = record.dataset.legacy === 'true' ? Math.max(0, ...values) : values.find(function (value) { return value > 0; });
    if (!n) return;
    record.querySelectorAll('b').forEach(function (value) {
      if (format === 'time') value.textContent = Math.floor(n/60) + ':' + String(n % 60).padStart(2, '0');
      else if (format === 'progress') {
        var stage = Math.ceil(n / 100);
        var percent = n % 100 || 100;
        value.textContent = value.lang === 'zh-TW' ? '第 ' + stage + ' 關 · ' + percent + '%' : 'Stage ' + stage + ' · ' + percent + '%';
      } else value.textContent = String(n);
    });
    try {
      if (record.dataset.bestLabelKey) {
        var extra = JSON.parse(localStorage.getItem(record.dataset.bestLabelKey));
        if (extra?.score === n && typeof extra.label === 'string' && extra.label.trim()) {
          // Harbor stores its medal in English; show it in the language of the page.
          var zh = { Bronze: '銅牌', Silver: '銀牌', Gold: '金牌', Platinum: '白金牌' }[extra.label] || extra.label;
          record.querySelectorAll('b').forEach(function (value) {
            value.textContent += ' · ' + (value.lang === 'zh-TW' ? zh : extra.label);
          });
        }
      }
    } catch (_) {}
    record.hidden = false;
  });
`;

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
      var LABEL_OPEN = '開啟選單';
      var LABEL_CLOSE = '關閉選單';
      var root = document.documentElement;
      var navBar = navMenu.closest('.site-nav');
      var head = document.createElement('li');
      head.className = 'site-nav__drawer-head';
      head.innerHTML = '<span class="site-nav__drawer-title">MENU</span>' +
        '<button type="button" class="site-nav__close" aria-label="關閉選單">' +
        '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
        '<line x1="3" y1="3" x2="17" y2="17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' +
        '<line x1="17" y1="3" x2="3" y2="17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' +
        '</svg></button>';
      navMenu.insertBefore(head, navMenu.firstChild);
      var closeBtn = head.querySelector('.site-nav__close');
      var scrim = document.createElement('div');
      scrim.className = 'site-nav__scrim';
      (navBar || document.body).appendChild(scrim);
      function setOpen(open, returnFocus) {
        navMenu.classList.toggle('is-open', open);
        scrim.classList.toggle('is-open', open);
        root.classList.toggle('nav-open', open);
        hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
        hamburger.setAttribute('aria-label', open ? LABEL_CLOSE : LABEL_OPEN);
        if (open) {
          requestAnimationFrame(() => requestAnimationFrame(() => {
            if (navMenu.classList.contains('is-open')) closeBtn.focus({ preventScroll: true });
          }));
        } else if (returnFocus) hamburger.focus();
      }
      hamburger.addEventListener('click', function () {
        setOpen(!navMenu.classList.contains('is-open'), false);
      });
      closeBtn.addEventListener('click', function () { setOpen(false, true); });
      scrim.addEventListener('click', function () { setOpen(false, false); });
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.site-nav')) setOpen(false, false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && navMenu.classList.contains('is-open')) setOpen(false, true);
      });
      navMenu.addEventListener('click', function (e) {
        if (e.target.closest('a')) setOpen(false, false);
      });
      window.addEventListener('resize', function () {
        if (window.innerWidth > 640 && navMenu.classList.contains('is-open')) setOpen(false, false);
      });
    }
  })();
document.querySelectorAll('.js-year').forEach(function (el) { el.textContent = new Date().getFullYear(); });`;

const STUDIO = { en: 'KYMI STUDIO is a two-person studio by engineer K and writer Mimi, making lifestyle apps, macOS utilities, free browser games and e-books about finance, technology and gentle minimalism.', 'zh-TW': 'KYMI STUDIO 趣味工作室是由工程師 K 與寫作者 Mimi 組成的雙人工作室，做生活 App、macOS 小工具、免費網頁遊戲與電子書，分享財經科技、生活體悟與溫柔減法。' };
const STUDIO_LD = '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://kymistudio.tw/#org","name":"KYMI STUDIO","alternateName":"KYMI STUDIO 趣味工作室","url":"https://kymistudio.tw/","logo":"https://kymistudio.tw/images/logo.png","email":"hello@kymistudio.tw","sameAs":["https://github.com/kymistudio","https://kymistudio.gumroad.com/"],"founder":[{"@type":"Person","@id":"https://kymistudio.tw/about#k","name":"K"},{"@type":"Person","@id":"https://kymistudio.tw/about#mimi","name":"Mimi"}]},{"@type":"WebSite","@id":"https://games.kymistudio.tw/#website","url":"https://games.kymistudio.tw/","name":"KYMI STUDIO GAMES","description":"KYMI STUDIO is a two-person studio by engineer K and writer Mimi, making lifestyle apps, macOS utilities, free browser games and e-books about finance, technology and gentle minimalism.","publisher":{"@id":"https://kymistudio.tw/#org"}}]}</script>';

function lobbyFooter() {
  return `<footer class="footer">
  <p class="footer__brand">KYMI STUDIO</p>
  <p class="footer__copyright">KYMI STUDIO 趣味工作室 — K 與 Mimi 的雙人工作室</p>
  <nav class="footer__links" aria-label="站點連結"><a href="https://kymistudio.tw/">主站</a><a href="https://blog.kymistudio.tw/">BLOG</a><a href="https://games.kymistudio.tw/">GAMES</a><a href="https://kymistudio.tw/privacy">隱私權政策</a></nav>
  <div class="footer__contact"><a class="footer__contact-label" href="mailto:hello@kymistudio.tw">hello@kymistudio.tw</a></div>
  <p class="footer__copyright">© <span class="js-year">${new Date().getFullYear()}</span> KYMI STUDIO 趣味工作室. All rights reserved.</p>
</footer>`;
}

export function faviconLink(root: string, icon?: string): string {
  return icon
    ? `<link rel="icon" type="image/svg+xml" href="${escapeHtml(icon)}">`
    : `<link rel="icon" type="image/png" sizes="64x64" href="${escapeHtml(root)}static/favicon-64.png">`;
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
${faviconLink(o.root, o.icon)}
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>${escapeHtml(o.title)}</title>
<meta name="description" content="${escapeHtml(o.description)}">
<link rel="canonical" href="${escapeHtml(o.canonical)}">
${o.lobby ? `${STUDIO_LD}\n` : ''}<link rel="stylesheet" href="${o.root}static/site.css${o.assetVersion ? `?v=${encodeURIComponent(o.assetVersion)}` : ''}">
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

function recordLine(keys: string[], format: ScoreFormat, legacy = false, bestLabelKey?: string): string {
  const label = { points: UI.best, time: UI.bestTime, progress: UI.bestProgress }[format]!;
  const values = LANGS.map((lang) => `<b lang="${lang}" data-l="${lang}"></b>`).join('');
  const extra = bestLabelKey ? ` data-best-label-key="${escapeHtml(bestLabelKey)}"` : '';
  return `<p class="best" hidden data-record-format="${format}" data-record-keys="${escapeHtml(JSON.stringify(keys))}" data-legacy="${legacy}"${extra}>${bilingual(label)} · ${values}</p>`;
}

function cardText(g: { title: Record<string, string>; description: Record<string, string> }, tags: Tag[], record: string, recommended = false): string {
  const badge = recommended ? `<span class="start-badge">${bilingual(UI.startHere!)}</span>` : '';
  const chips = tags.map((tag) => `<li${tag === 'advanced' ? ' class="advanced"' : ''}>${bilingual(TAGS[tag])}</li>`).join('');
  return `<div class="card-info">
<h3>${bilingual(g.title)}</h3>
${altName(g.title)}
<p class="card-copy">${bilingual(g.description)}</p>
<ul class="play-tags">${chips}</ul>
${record}
</div>${badge}`;
}

function gameCard(g: GameManifest, opts: RenderOptions): string {
  const format = g.scoreFormat ?? 'points';
  const key = bestKeyFor(g.slug, format).slice(g.slug.length + 1);
  const labelKey = g.bestLabelKey ? `gk:${g.slug}:v1:${g.bestLabelKey}` : undefined;
  const record = recordLine([`gk:${g.slug}:v1:${key}`, `gk:${g.slug}:${key}`], format, false, labelKey);
  const path = publicPath(g.slug, opts);
  const listing = NATIVE_GAMES[g.slug];
  const tags: Tag[] = [...(listing?.tags ?? [])];
  if (g.controls.includes('touch')) tags.unshift('touch');
  return `<a class="card" data-ga-event="game_click" data-ga-name="${escapeHtml(pick(g.title, 'zh-TW'))}" href="./${path}/" data-slug="${g.slug}" data-best="${key}">
<img src="./${path}/game/${escapeHtml(g.cover)}" alt="" loading="lazy" width="320" height="180">
${cardText({ title: g.title, description: listing?.copy ?? g.description }, tags, record, g.slug === RECOMMENDED)}
</a>`;
}

function legacyCard(g: LegacyGame): string {
  const media = g.cover
    ? `<img src="${escapeHtml(g.href)}${escapeHtml(g.cover)}" alt="" loading="lazy" width="320" height="180">`
    : `<div class="icon" aria-hidden="true">${escapeHtml(g.icon)}</div>`;
  return `<a class="card legacy" data-ga-event="game_click" data-ga-name="${escapeHtml(pick(g.title, 'zh-TW'))}" href="${escapeHtml(g.href)}">
${media}
${cardText(g, g.tags, recordLine(g.recordKeys, 'points', true))}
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
  const cards: Record<Category, string[]> = {
    action: [],
    casualSim: [],
    puzzle: [],
  };
  const native = [...games].sort((a, b) => Number(b.slug === RECOMMENDED) - Number(a.slug === RECOMMENDED));
  for (const game of native) cards[NATIVE_GAMES[game.slug]?.category ?? 'action'].push(gameCard(game, opts));
  for (const game of legacy) cards[game.category].push(legacyCard(game));
  const sections = (Object.keys(CATEGORIES) as Category[]).map((category) => cards[category].length ? `<section class="game-category" aria-labelledby="category-${category}">
<h2 id="category-${category}">${bilingual(CATEGORIES[category])}</h2>
<div class="grid">${cards[category].join('\n')}</div>
</section>` : '');
  const body = `<header class="lobby-head">
<div class="lang-switch"><button data-set-lang="en">EN</button><button data-set-lang="zh-TW">繁中</button></div>
<h1>${bilingual(UI.games!)}</h1><p class="tagline">${bilingual(UI.tagline!)}</p>
<p class="tagline">${bilingual(STUDIO)}</p>
</header>
<main class="catalog">
${sections.join('\n')}
</main>
<div class="lobby-support"><a class="support" data-sponsor-provider="vocus" data-sponsor-location="games_lobby" href="${SUPPORT_URL}" target="_blank" rel="noopener">${bilingual(UI.support!)}</a><a class="support-secondary" data-sponsor-provider="ecpay" data-sponsor-location="games_lobby_ecpay" href="${SUPPORT_URL_ECPAY}" target="_blank" rel="noopener">${bilingual(UI.supportEcpay!)}</a></div>`;
  return shell({
    assetVersion: opts.assetVersion,
    siteName: opts.siteName,
    title: `GAMES · ${opts.siteName}`,
    description: STUDIO.en,
    canonical: opts.siteUrl,
    root: './',
    body,
    script: LOBBY_SCRIPT,
    lobby: true,
  });
}

/** `assets.favicon`: file name of a favicon inside the game build (e.g. favicon.svg), used for the page's browser tab. */
export function renderGamePage(game: GameManifest, opts: RenderOptions, assets: { favicon?: string } = {}): string {
  const body = `<header class="game-header"><a class="back" href="../">${bilingual(UI.back!)}</a><h1 class="sr-only">${bilingual(game.title)}</h1></header>
<div class="frame ${game.orientation}"><iframe src="./game/index.html?v=${encodeURIComponent(game.version)}" title="${escapeHtml(game.title.en)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>
<section class="about"><p>${bilingual(game.description)}</p><h2>${bilingual(UI.howTo!)}</h2><p>${bilingual(game.instructions)}</p></section>
<div class="lobby-support"><a class="support" data-sponsor-provider="vocus" data-sponsor-location="game_page" href="${SUPPORT_URL}" target="_blank" rel="noopener">${bilingual(UI.support!)}</a><a class="support-secondary" data-sponsor-provider="ecpay" data-sponsor-location="game_page_ecpay" href="${SUPPORT_URL_ECPAY}" target="_blank" rel="noopener">${bilingual(UI.supportEcpay!)}</a></div>`;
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
