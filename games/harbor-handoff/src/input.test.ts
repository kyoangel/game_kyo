import { describe, expect, it } from 'vitest';
import { dockColumnAt, dockLayoutMetrics, GangwayInput, type InputContext } from './input.ts';

function makeContext(width: number, height: number, position = 0.5): InputContext {
  const metrics = dockLayoutMetrics(width, height);
  return {
    handleX: metrics.docks[0]! + metrics.spacing * position,
    railY: metrics.rail,
    position,
    dockAt: (x: number) => (x - metrics.docks[0]!) / metrics.spacing,
    dockColumnAt: (x: number, y: number) => dockColumnAt(metrics, x, y),
  };
}

describe('gangway tap and drag input', () => {
  it('targets a dock when tapping its waiting crowd, pier, or ferry on both portrait and landscape', () => {
    for (const [w, h] of [[960, 540], [540, 840]] as const) {
      const metrics = dockLayoutMetrics(w, h);
      const input = new GangwayInput();
      const ctx = makeContext(w, h, 0.5);

      // Tap Dock 0 waiting crowd
      expect(input.down(1, metrics.docks[0]!, metrics.shore - 60, ctx)).toEqual({ type: 'none' });
      expect(input.up(1, metrics.docks[0]!, metrics.shore - 60, ctx)).toEqual({ type: 'tap', dock: 0 });

      // Tap Dock 2 ferry
      expect(input.down(2, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });
      expect(input.up(2, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'tap', dock: 2 });

      // Tap Dock 1 dock header/pier
      expect(input.down(3, metrics.docks[1]!, metrics.shore - 105, ctx)).toEqual({ type: 'none' });
      expect(input.up(3, metrics.docks[1]!, metrics.shore - 105, ctx)).toEqual({ type: 'tap', dock: 1 });
    }
  });

  it('ignores taps outside dock columns such as header and bottom HUD', () => {
    const metrics = dockLayoutMetrics(960, 540);
    const input = new GangwayInput();
    const ctx = makeContext(960, 540, 0.5);

    // Top title header
    expect(input.down(1, metrics.docks[0]!, 40, ctx)).toEqual({ type: 'none' });
    expect(input.up(1, metrics.docks[0]!, 40, ctx)).toEqual({ type: 'none' });

    // Bottom HUD panel
    expect(input.down(2, metrics.docks[1]!, 500, ctx)).toEqual({ type: 'none' });
    expect(input.up(2, metrics.docks[1]!, 500, ctx)).toEqual({ type: 'none' });

    // Far left margin outside Dock 0 column
    expect(input.down(3, 10, metrics.fleetY, ctx)).toEqual({ type: 'none' });
    expect(input.up(3, 10, metrics.fleetY, ctx)).toEqual({ type: 'none' });
  });

  it('starts a drag when pressing the handle and does not fire a tap at the end of the drag', () => {
    const metrics = dockLayoutMetrics(960, 540);
    const input = new GangwayInput();
    const ctx = makeContext(960, 540, 0);

    // Grab handle at Dock 0 (with a slight right offset)
    const down = input.down(1, ctx.handleX + 12, ctx.railY, ctx);
    expect(down).toEqual({ type: 'dragStart' });

    // Drag partway toward Dock 1 (still closer to Dock 0: 0.35), then release over Dock 1's column
    const moveX = metrics.docks[0]! + metrics.spacing * 0.35 + 12;
    expect(input.move(1, moveX, metrics.fleetY, ctx)).toEqual({ type: 'dragMove', target: expect.closeTo(0.35, 2) });
    const up = input.up(1, moveX, metrics.fleetY, ctx);
    expect(up).toEqual({ type: 'dragEnd', dock: 0 });
    expect(up.type).not.toBe('tap');
  });

  it('cancels a tap candidate when the pointer drags past slop, never firing a tap on release', () => {
    const metrics = dockLayoutMetrics(960, 540);
    const input = new GangwayInput();
    const ctx = makeContext(960, 540, 0);

    expect(input.down(1, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });
    expect(input.move(1, metrics.docks[2]! - 45, metrics.fleetY, ctx)).toEqual({ type: 'none' });
    expect(input.up(1, metrics.docks[2]! - 45, metrics.fleetY, ctx)).toEqual({ type: 'none' });
  });

  it('allows small finger jitter during a tap without cancelling it', () => {
    const metrics = dockLayoutMetrics(540, 840);
    const input = new GangwayInput();
    const ctx = makeContext(540, 840, 0.5);

    expect(input.down(1, metrics.docks[0]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });
    expect(input.move(1, metrics.docks[0]! + 6, metrics.fleetY - 5, ctx)).toEqual({ type: 'none' });
    expect(input.up(1, metrics.docks[0]! + 6, metrics.fleetY - 5, ctx)).toEqual({ type: 'tap', dock: 0 });
  });

  it('cancels active drag or tap cleanly on pointercancel', () => {
    const metrics = dockLayoutMetrics(960, 540);
    const input = new GangwayInput();
    const ctx = makeContext(960, 540, 1);

    expect(input.down(1, ctx.handleX, ctx.railY, ctx)).toEqual({ type: 'dragStart' });
    expect(input.cancel(1)).toEqual({ type: 'dragCancel' });
    expect(input.up(1, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });

    expect(input.down(2, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });
    expect(input.cancel(2)).toEqual({ type: 'none' });
    expect(input.up(2, metrics.docks[2]!, metrics.fleetY, ctx)).toEqual({ type: 'none' });
  });

  it('keeps each dock column tap zone at least 44 CSS px wide on phone viewports', () => {
    const viewports = [
      { viewW: 360, viewH: 640, canvasW: 540, canvasH: 840 },
      { viewW: 390, viewH: 844, canvasW: 540, canvasH: 840 },
      { viewW: 844, viewH: 390, canvasW: 960, canvasH: 540 },
    ];
    for (const vp of viewports) {
      const scale = Math.min(vp.viewW / vp.canvasW, vp.viewH / vp.canvasH);
      const metrics = dockLayoutMetrics(vp.canvasW, vp.canvasH);
      const columnCssWidth = metrics.spacing * scale;
      const columnCssHeight = (metrics.tapBottom - metrics.tapTop) * scale;
      expect(columnCssWidth).toBeGreaterThanOrEqual(44);
      expect(columnCssHeight).toBeGreaterThanOrEqual(44);
    }
  });
});
