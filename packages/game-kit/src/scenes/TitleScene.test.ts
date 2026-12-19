import { afterEach, expect, it, vi } from 'vitest';
import { openTitleSponsor } from './TitleScene.ts';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));
afterEach(() => vi.unstubAllGlobals());

it('tracks the title sponsor location and provider before opening the support link', () => {
  const kymiTrack = vi.fn();
  const open = vi.fn();
  vi.stubGlobal('window', { kymiTrack, open });
  const url = 'https://vocus.cc/pay/donate/6b1b99718ae5d3f141dae2b4';
  openTitleSponsor(url);
  expect(kymiTrack).toHaveBeenCalledExactlyOnceWith('sponsor_click', {
    sponsor_location: 'games_title', sponsor_provider: 'vocus',
  });
  expect(open).toHaveBeenCalledExactlyOnceWith(url, '_blank', 'noopener');
  expect(kymiTrack).toHaveBeenCalledBefore(open);
});
