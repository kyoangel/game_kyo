import { afterEach, expect, it, vi } from 'vitest';
import { openTitleSponsor } from './TitleScene.ts';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));
afterEach(() => vi.unstubAllGlobals());

it('tracks the title sponsor location and provider before opening the support link', () => {
  const kymiTrack = vi.fn();
  const open = vi.fn();
  vi.stubGlobal('window', { kymiTrack, open });
  const url = 'https://p.ecpay.com.tw/example';
  openTitleSponsor(url);
  expect(kymiTrack).toHaveBeenCalledExactlyOnceWith('sponsor_click', {
    sponsor_location: 'games_title', sponsor_provider: 'ecpay',
  });
  expect(open).toHaveBeenCalledExactlyOnceWith(url, '_blank', 'noopener');
  expect(kymiTrack).toHaveBeenCalledBefore(open);
});
