import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GameManifest } from '../../packages/game-kit/src/manifest.ts';
import { buildSearchIndex, escapeHtml, renderGamePage, renderLobby, SUPPORT_URL, SUPPORT_URL_ECPAY, type LegacyGame } from './render.ts';

const game = (over: Partial<GameManifest> = {}): GameManifest => ({
  slug: 'dodge-drop',
  version: '0.1.0',
  title: { en: 'Dodge Drop', 'zh-TW': '閃避落塊' },
  description: { en: 'Dodge <blocks> & win' },
  instructions: { en: 'Move left and right.' },
  tags: ['arcade', 'reflex'],
  orientation: 'portrait',
  controls: ['mouse'],
  cover: 'cover.svg',
  targets: ['site'],
  releases: {},
  ...over,
});
const legacy: LegacyGame[] = [
  { href: './merge10/', icon: '🔢', title: { en: 'Math Merge 10', 'zh-TW': '湊十消消樂' }, description: { en: 'Make 10', 'zh-TW': '湊出 10' }, category: 'puzzle', tags: ['touch'], recordKeys: ['mathMerge10BestScore'] },
];
const opts = { siteUrl: 'https://example.test/root/', siteName: 'KYMI STUDIO', publicPaths: { 'dodge-drop': 'neon-rush' } };

describe('escapeHtml', () => {
  it('escapes the five special characters', () => expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'));
});

it('indexes bilingual public names, legacy links and published paths', () => {
  const updatedAt = '2026-12-12';
  const { items } = buildSearchIndex([game()], legacy, opts, updatedAt);
  expect(items).toEqual([
    { type: 'game', title: '閃避落塊 Dodge Drop', description: 'Dodge <blocks> & win',
      url: 'https://example.test/root/neon-rush/', tags: ['arcade', 'reflex', 'Dodge Drop'], updatedAt },
    { type: 'game', title: '湊十消消樂 Math Merge 10', description: '湊出 10',
      url: 'https://example.test/root/merge10/', tags: ['Math Merge 10'], updatedAt },
  ]);
});

it('only lists Math Merge 10 among legacy games in the lobby and search index', () => {
  const published: LegacyGame[] = JSON.parse(readFileSync(new URL('../legacy-games.json', import.meta.url), 'utf8'));
  expect(published.map((entry) => entry.href)).toEqual(['./merge10/']);
  const publishedLobby = renderLobby([], published, opts);
  expect(publishedLobby).toContain('href="./merge10/"');
  expect(publishedLobby).toContain('<img src="./merge10/cover.svg" alt="" loading="lazy" width="320" height="180">');
  expect(publishedLobby).not.toContain('<div class="icon" aria-hidden="true">🔢</div>');
  expect(buildSearchIndex([], published, opts, '2026-12-12').items.map((item) => item.url))
    .toEqual(['https://example.test/root/merge10/']);
});

it('keeps the legacy emoji icon when a cover is absent', () => {
  expect(renderLobby([], legacy, opts)).toContain('<div class="icon" aria-hidden="true">🔢</div>');
});

describe('renderLobby', () => {
  const html = renderLobby([game()], legacy, opts);
  it('links each game with a relative URL and cover', () => {
    expect(html).toContain('href="./neon-rush/"');
    expect(html).not.toContain('href="./dodge-drop/"');
    expect(html).toContain('src="./neon-rush/game/cover.svg"');
    expect(html).toContain('data-slug="dodge-drop"');
  });
  it('renders both languages, falling back to en', () => {
    expect(html).toContain('<span lang="zh-TW" data-l="zh-TW">閃避落塊</span>');
    const fallback = renderLobby([game({ slug: 'example-game' })], [], opts);
    expect(fallback).toContain('<span lang="zh-TW" data-l="zh-TW">Dodge &lt;blocks&gt; &amp; win</span>');
  });
  it('escapes manifest text', () => expect(renderLobby([game({ slug: 'example-game' })], [], opts)).not.toContain('<blocks>'));
  it('a time-scored game card reads its bestTime key and shows m:ss under "Best time"', () => {
    expect(html).toContain('data-best="best"');
    const timed = renderLobby([{ ...game(), scoreFormat: 'time' }], [], opts);
    expect(timed).toContain('data-best="bestTime"');
    expect(timed).toContain('Best time');
    expect(timed).toContain('最佳時間');
    expect(timed).toContain("Math.floor(n/60)");
  });
  it('game links follow the language switch with ?lang=', () => {
    expect(html).toContain("querySelectorAll('a.card')");
    expect(html).toContain("'?lang='+l");
    expect(html).toContain('gkLinks(l)');
  });
  it('puts Harbor Handoff alone in a Casual Simulation section after Action', () => {
    const lobby = renderLobby([game(), game({ slug: 'harbor-handoff', controls: ['touch'] })], legacy, opts);
    const section = (id: string) => lobby.split(`id="category-${id}"`)[1]?.split('</section>')[0] ?? '';
    expect(lobby).toContain('Casual Simulation');
    expect(lobby).toContain('休閒模擬');
    expect(section('casualSim')).toContain('data-slug="harbor-handoff"');
    expect(section('casualSim')).not.toContain('data-slug="dodge-drop"');
    expect(section('action')).not.toContain('data-slug="harbor-handoff"');
    expect(lobby.indexOf('category-action')).toBeLessThan(lobby.indexOf('category-casualSim'));
    expect(lobby.indexOf('category-casualSim')).toBeLessThan(lobby.indexOf('category-puzzle'));
  });
  it('includes legacy cards and links to the shared search', () => {
    expect(html).toContain('href="./merge10/"');
    expect(html).toContain('href="https://kymistudio.tw/search/?from=games"');
    expect(html).not.toContain('data-filter=');
  });
  it('sets canonical to siteUrl and omits legacy game directory prefixes', () => {
    expect(html).toContain('<link rel="canonical" href="https://example.test/root/">');
    expect(html).not.toMatch(/\/game_[\w-]+\//);
  });
});

describe('KYMI STUDIO branding', () => {
  const html = renderLobby([game()], legacy, opts);
  it('has the brand header, main-site link, no save note and no Game Kyo wording', () => {
    expect(html).toContain('KYMI STUDIO');
    expect(html).toContain('href="https://kymistudio.tw/"');
    expect(html).not.toContain('舊站進度無法轉移');
    expect(html).not.toContain('Game Kyo');
  });
  it('shows the other-language name on each card', () => {
    expect(html).toContain('<p class="alt-name"><span lang="en" data-l="en">閃避落塊</span>');
  });

});

describe('renderGamePage', () => {
  const html = renderGamePage(game(), opts);
  it('embeds the game build in an iframe, versioned so a release is never served from a stale cache', () =>
    expect(html).toContain('src="./game/index.html?v=0.1.0"'));
  it('uses an orientation class for the frame', () => expect(html).toContain('class="frame portrait"'));
  it('links back to the lobby and the shared stylesheet', () => {
    expect(html).toContain('href="../"');
    expect(html).toContain('href="../static/site.css"');
  });
  it('has SEO title, description and canonical', () => {
    expect(html).toContain('<title>Dodge Drop · KYMI STUDIO</title>');
    expect(html).toContain('<meta name="description" content="Dodge &lt;blocks&gt; &amp; win">');
    expect(html).toContain('<link rel="canonical" href="https://example.test/root/neon-rush/">');
  });
  it('shows instructions', () => expect(html).toContain('Move left and right.'));
  it('offers Vocus as the primary and ECPay as the secondary sponsor link with game_page analytics tags', () => {
    expect(html).toContain(`<a class="support" data-sponsor-provider="vocus" data-sponsor-location="game_page" href="${SUPPORT_URL}" target="_blank" rel="noopener">`);
    expect(html).toContain(`<a class="support-secondary" data-sponsor-provider="ecpay" data-sponsor-location="game_page_ecpay" href="${SUPPORT_URL_ECPAY}" target="_blank" rel="noopener">`);
  });
  it('honours ?lang= and reloads the game when the language switches', () => {
    expect(html).toContain("get('lang')");
    expect(html).toContain('contentWindow.location.reload()');
  });
  it('keeps the wrapper navigation compact and puts lobby support above the shared footer', () => {
    const lobby = renderLobby([game()], legacy, opts);
    const support = `<a class="support" data-sponsor-provider="vocus" data-sponsor-location="games_lobby" href="${SUPPORT_URL}" target="_blank" rel="noopener">`;
    const ecpay = `<a class="support-secondary" data-sponsor-provider="ecpay" data-sponsor-location="games_lobby_ecpay" href="${SUPPORT_URL_ECPAY}" target="_blank" rel="noopener">`;
    const footerEnd = '<a href="https://games.kymistudio.tw/">GAMES</a><a href="https://kymistudio.tw/privacy">隱私權政策</a></nav>';
    expect(html).not.toContain('class="site-nav"');
    expect(html).not.toContain('class="footer"');
    expect(html).not.toContain(support);
    expect(html).toContain('← 回遊戲大廳');
    expect(lobby.indexOf(support)).toBeGreaterThan(0);
    expect(lobby.indexOf(support)).toBeLessThan(lobby.indexOf('<footer'));
    expect(lobby).toContain(ecpay);
    expect(lobby).toContain('<span lang="zh-TW" data-l="zh-TW">🧋 請工作室喝杯珍奶 NT$100</span>');
    expect(lobby).toContain('<span lang="en" data-l="en">🧋 Buy us a bubble tea (NT$100)</span>');
    expect(lobby).toContain('<span lang="zh-TW" data-l="zh-TW">綠界自訂金額</span>');
    expect(lobby).toContain('<span lang="en" data-l="en">Custom amount (ECPay)</span>');
    expect(lobby.match(/<footer class="footer">/g)).toHaveLength(1);
    expect(lobby).toContain(footerEnd);
    expect(lobby).toContain('aria-current="page">GAMES</a>');
    expect(lobby).toContain('aria-controls="nav-menu"');
    expect(SUPPORT_URL).toBe('https://vocus.cc/pay/donate/6b1b99718ae5d3f141dae2b4');
    expect(SUPPORT_URL_ECPAY).toBe('https://p.ecpay.com.tw/17369E9');
  });
});

describe('browser tab icons', () => {
  const iconLinks = (html: string) => html.match(/<link\b[^>]*\brel="icon"[^>]*>/g);
  it('uses one studio icon in the lobby and one in a wrapper without a game icon', () => {
    expect(iconLinks(renderLobby([game()], legacy, opts))).toEqual([
      '<link rel="icon" type="image/png" sizes="64x64" href="./static/favicon-64.png">',
    ]);
    expect(iconLinks(renderGamePage(game(), opts))).toEqual([
      '<link rel="icon" type="image/png" sizes="64x64" href="../static/favicon-64.png">',
    ]);
  });
  it('uses one game icon in a wrapper when its build ships one', () => {
    expect(iconLinks(renderGamePage(game(), opts, { favicon: 'favicon.svg' }))).toEqual([
      '<link rel="icon" type="image/svg+xml" href="./game/favicon.svg">',
    ]);
  });
});

describe('mobile page chrome', () => {
  const page = renderGamePage(game(), opts);
  const lobby = renderLobby([game()], legacy, opts);
  it('uses a notch-safe viewport and links the web app manifest + touch icon on every page', () => {
    for (const html of [page, lobby]) {
      expect(html).toContain('viewport-fit=cover');
      expect(html).toContain('rel="manifest"');
      expect(html).toContain('apple-mobile-web-app-capable');
      expect(html).toContain('rel="apple-touch-icon"');
    }
    expect(page).toContain('href="../static/manifest.webmanifest"');
    expect(lobby).toContain('href="./static/manifest.webmanifest"');
  });
  it('marks only the game page for the full-viewport layout and labels the back icon', () => {
    expect(page).toContain('<html lang="en" data-lang="en" class="game-page">');
    expect(lobby).not.toContain('game-page');
    expect(page).toMatch(/<a class="back" href="\.\.\/"><span lang="en"[^>]*>← All games<\/span><span lang="zh-TW"[^>]*>← 回遊戲大廳<\/span>/);
  });
});

describe('static asset cache busting', () => {
  it('appends ?v=<assetVersion> to site.css on lobby and game pages', () => {
    const v = { ...opts, assetVersion: 'abc123' };
    expect(renderLobby([game()], legacy, v)).toContain('static/site.css?v=abc123"');
    expect(renderGamePage(game(), v)).toContain('static/site.css?v=abc123"');
  });
  it('omits the query when no version is given', () => {
    expect(renderLobby([game()], legacy, opts)).toContain('static/site.css"');
  });
});
