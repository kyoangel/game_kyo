import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildSearchIndex, renderGamePage, renderLobby, type LegacyGame } from '../site/src/render.ts';
import { analyticsHead } from '../site/src/analytics.ts';
import { buildGames } from './build-games.ts';

/** Games published under a different URL folder than their internal slug (storage keys keep the slug). */
const PUBLIC_PATHS: Record<string, string> = { 'dodge-drop': 'neon-rush' };
const out = resolve('dist/site');
const siteUrl = process.env.SITE_URL ?? 'https://games.kymistudio.tw/';
// Content hash of the shared stylesheet: new CSS → new URL, so browsers never pair new HTML with stale CSS.
const assetVersion = createHash('sha256').update(readFileSync('site/static/site.css')).digest('hex').slice(0, 10);
const opts = { siteUrl: siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`, siteName: 'KYMI STUDIO', publicPaths: PUBLIC_PATHS, assetVersion };

rmSync(out, { recursive: true, force: true });
const games = await buildGames('site', out, (slug) => `${PUBLIC_PATHS[slug] ?? slug}/game`);
const legacy = JSON.parse(readFileSync('site/legacy-games.json', 'utf8')) as LegacyGame[];

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), renderLobby(games, legacy, opts));
const buildDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
writeFileSync(join(out, 'search-index.json'), JSON.stringify(buildSearchIndex(games, legacy, opts, buildDate)) + '\n');
for (const game of games) {
  const dir = PUBLIC_PATHS[game.slug] ?? game.slug;
  const frame = join(out, dir, 'game', 'index.html');
  const html = readFileSync(frame, 'utf8');
  writeFileSync(frame, html.replace('</head>', analyticsHead('../../') + '\n</head>'));
  const favicon = existsSync(join(out, dir, 'game', 'favicon.svg')) ? 'favicon.svg' : undefined;
  writeFileSync(join(out, dir, 'index.html'), renderGamePage(game, opts, { favicon }));
}
cpSync('site/static', join(out, 'static'), { recursive: true });
cpSync('site/static/favicon.ico', join(out, 'favicon.ico'));
console.log(`[site] ${games.length} game(s) + ${legacy.length} legacy card(s) → ${out}`);
