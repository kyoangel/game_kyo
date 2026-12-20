import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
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

it('tracks Vocus donations and detects sponsor providers in priority order', () => {
  const script = readFileSync(new URL('../static/analytics.js', import.meta.url), 'utf8');
  const events: Array<[string, Record<string, string>]> = [];
  let listener: ((event: { target: { closest: () => unknown } }) => void) | undefined;
  const dataLayer: unknown[] = [];
  const window = {
    dataLayer,
    top: null as unknown,
    kymiTrack: (_name: string, _params: Record<string, string>) => {},
  };
  window.top = window;
  runInNewContext(script, {
    window,
    document: {
      referrer: '',
      addEventListener: (_type: string, fn: typeof listener) => { listener = fn; },
    },
    location: new URL('https://games.kymistudio.tw/'),
    URL,
    Date,
  });
  window.kymiTrack = (name: string, params: Record<string, string>) => events.push([name, params]);

  const click = (href: string, dataset: Record<string, string> = {}) => {
    const url = new URL(href);
    const link = { hostname: url.hostname, pathname: url.pathname, protocol: url.protocol, dataset };
    listener?.({ target: { closest: () => link } });
    return events.at(-1);
  };

  expect(click('https://vocus.cc/pay/donate/6b1b99718ae5d3f141dae2b4', {
    sponsorProvider: 'vocus', sponsorLocation: 'games_lobby',
  })).toEqual(['sponsor_click', { sponsor_location: 'games_lobby', sponsor_provider: 'vocus' }]);
  expect(click('https://p.ecpay.com.tw/17369E9')).toEqual([
    'sponsor_click', { sponsor_location: 'other', sponsor_provider: 'ecpay' },
  ]);
  expect(click('https://vocus.cc/pay/donate/6b1b99718ae5d3f141dae2b4')).toEqual([
    'sponsor_click', { sponsor_location: 'other', sponsor_provider: 'vocus' },
  ]);
  expect(click('mailto:hello@example.test', { gaEvent: 'sponsor_click' })).toEqual([
    'sponsor_click', { sponsor_location: 'other', sponsor_provider: 'email' },
  ]);
  expect(click('mailto:hello@example.test', { gaEvent: 'sponsor_click', sponsorProvider: 'custom' })).toEqual([
    'sponsor_click', { sponsor_location: 'other', sponsor_provider: 'custom' },
  ]);
});

it('silences GA for browsers flagged with ?ga_internal=1 and clears the flag with ?ga_internal=0', () => {
  const script = readFileSync(new URL('../static/analytics.js', import.meta.url), 'utf8');
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  const visit = (url: string) => {
    const dataLayer: unknown[] = [];
    const window: Record<string, unknown> = { dataLayer, top: null };
    window.top = window;
    runInNewContext(script, {
      window, localStorage, location: new URL(url), URL, URLSearchParams, Date,
      document: { referrer: '', addEventListener: () => {} },
    });
    const commands = (dataLayer as ArrayLike<unknown>[]).map((args) => Array.from(args));
    return { disabled: window['ga-disable-G-Q92BN5T9TH'] === true, commands };
  };
  const real = visit('https://games.kymistudio.tw/');
  expect(real.disabled).toBe(false);
  expect(JSON.stringify(real.commands)).not.toContain('traffic_type');
  const flagged = visit('https://games.kymistudio.tw/?ga_internal=1');
  expect(flagged.disabled).toBe(true);
  expect(flagged.commands).toContainEqual(['set', { traffic_type: 'internal' }]);
  expect(visit('https://games.kymistudio.tw/chrono-blade/').disabled).toBe(true);
  expect(visit('https://games.kymistudio.tw/?ga_internal=0').disabled).toBe(false);
  expect(visit('https://games.kymistudio.tw/').disabled).toBe(false);
});
