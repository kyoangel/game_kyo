import { describe, expect, it } from 'vitest';
import { strings } from '../strings.ts';
import { UPGRADES } from '../sim/upgrades.ts';
import { podLabelPosition } from './pod-labels.ts';

describe('upgrade bubble labels', () => {
  it('provides a translated name and effect for every pod', () => {
    for (const locale of ['en', 'zh-TW']) {
      for (const id of [...UPGRADES.map(({ id }) => id), 'heart']) {
        expect(strings[locale]?.[`pb.u.${id}`]).toBeTruthy();
        expect(strings[locale]?.[`pb.effect.${id}`]).toBeTruthy();
        expect(strings.en?.[`pb.effect.${id}`]).not.toBe(strings['zh-TW']?.[`pb.effect.${id}`]);
      }
    }
  });

  it('keeps a label fully on-screen near the bottom right in either layout', () => {
    for (const [width, height] of [[720, 1280], [1280, 720]] as const) {
      const frame = { left: 12, top: 96, right: width - 12, bottom: height - 12 };
      const pod = { left: width - 90, top: height - 117, right: width - 10, bottom: height - 17 };
      const label = podLabelPosition(pod, { width: 270, height: 80 }, frame, [pod])!;
      expect(label.x + 135).toBeLessThanOrEqual(frame.right);
      expect(label.y - 40).toBeGreaterThanOrEqual(frame.top);
      expect(label.y + 40).toBeLessThan(pod.top);
    }
  });

  it('places a label above its bubble when the course prompt occupies the space below', () => {
    const pod = { left: 320, top: 367, right: 400, bottom: 467 };
    const prompt = { left: 200, top: 490, right: 520, bottom: 545 };
    const label = podLabelPosition(pod, { width: 270, height: 80 }, { left: 12, top: 72, right: 708, bottom: 708 }, [pod, prompt])!;
    expect(label.y + 40).toBeLessThan(pod.top);
  });
});

it('finds a nearby slot when all four direct sides of a landscape bubble are blocked', () => {
  const frame = { left: 12, right: 1268, top: 72, bottom: 708 };
  const pod = { left: 598, right: 682, top: 318, bottom: 417 };
  const obstacles = [
    pod,
    { left: 610, right: 670, top: 225, bottom: 300 }, // combo
    { left: 560, right: 720, top: 448, bottom: 508 }, // prompt
    { left: 335, right: 580, top: 335, bottom: 400 },
    { left: 700, right: 940, top: 335, bottom: 400 },
  ];
  const label = podLabelPosition(pod, { width: 238, height: 83 }, frame, obstacles);
  expect(label).toBeDefined();
  expect(obstacles.every((other) =>
    label!.x + 119 <= other.left || label!.x - 119 >= other.right ||
    label!.y + 41.5 <= other.top || label!.y - 41.5 >= other.bottom,
  )).toBe(true);
});

it('fits all three first-offer labels around the landscape triangle at every spawn heading', () => {
  const frame = { left: 12, right: 1268, top: 72, bottom: 708 };
  for (const centre of [{ x: 640, y: 360 }, { x: 550, y: 270 }, { x: 730, y: 450 }]) {
    for (let facing = 0; facing < 16; facing++) {
      const bubbles = Array.from({ length: 3 }, (_, index) => {
        const heading = (facing / 16 + index / 3) * 2 * Math.PI;
        const x = centre.x + 240 * Math.cos(heading);
        const y = centre.y + 240 * Math.sin(heading);
        return { left: x - 46, right: x + 46, top: y - 46, bottom: y + 57 };
      });
      const reserved = [
        ...bubbles,
        { left: 440, right: 840, top: 630, bottom: 680 },
        { left: centre.x - 42, right: centre.x + 42, top: centre.y - 135, bottom: centre.y - 67 },
        { left: centre.x - 63, right: centre.x + 63, top: centre.y - 63, bottom: centre.y + 63 },
      ];
      for (const [index, bubble] of bubbles.entries()) {
        const width = 300;
        const height = index === 1 ? 120 : 84;
        const pos = podLabelPosition(bubble, { width, height }, frame, reserved);
        expect(pos, `bubble ${index} at facing ${facing} from ${centre.x},${centre.y}`).toBeDefined();
        reserved.push({ left: pos!.x - width / 2, right: pos!.x + width / 2, top: pos!.y - height / 2, bottom: pos!.y + height / 2 });
      }
    }
  }
});
