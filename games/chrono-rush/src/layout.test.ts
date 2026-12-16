import { expect, it } from 'vitest';
import { chronoSize, compactCampLayout, playLayout, resultsLayout } from './layout.ts';

it.each([[390, 844], [844, 390], [1280, 720], [800, 450]])('keeps controls on the %i × %i canvas', (vw, vh) => {
  const { width, height } = chronoSize(vw, vh);
  const play = playLayout(width, height, true);
  expect(play.dashX + 94).toBeLessThan(width);
  expect(play.dashY + 42).toBeLessThan(height);
  expect(Math.max(play.dashY - play.jumpY - 84, play.dashX - play.jumpX - 188)).toBeGreaterThan(0);
  const camp = compactCampLayout(width, height);
  const lastCard = camp.card(camp.pageSize - 1);
  expect(lastCard.x + camp.cardWidth / 2).toBeLessThanOrEqual(width);
  expect(lastCard.y + 57).toBeLessThan(camp.footerY - 42);
  const results = resultsLayout(width, height);
  expect(results.action).toBeLessThan(results.secondary);
  expect(results.secondary + (results.portrait ? 43 : 26)).toBeLessThan(height);
});

it('keeps the portrait stall between the hero and dash button', () => {
  const layout = playLayout(720, 1280, true);
  expect(layout.stallY - 221).toBeGreaterThan(640);
  expect(layout.stallY + 221).toBeLessThan(layout.dashY - 42);
});
