import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GameManifest } from '../../packages/game-kit/src/manifest.ts';
import { renderLobby, renderGamePage } from './render.ts';

it('loads GA once in both page heads and labels lobby game clicks', () => {
  const game = JSON.parse(readFileSync('games/chrono-blade/game.json', 'utf8')) as GameManifest;
  const opts = { siteUrl: 'https://example.test/', siteName: 'Games' };
  const lobby = renderLobby([game], [], opts);
  expect(lobby).toContain('data-ga-event="game_click"');
  for (const page of [lobby, renderGamePage(game, opts)]) {
    const head = page.split('</head>')[0]!;
    expect(head.match(/G-Q92BN5T9TH/g)).toHaveLength(1);
    expect(head).toMatch(/static\/analytics\.js\?v=[a-f0-9]{10}/);
  }
});
