export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Point { x: number; y: number }
interface Size { width: number; height: number }

const GAP = 10;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

function fits({ x, y }: Point, { width, height }: Size, frame: Bounds, reserved: readonly Bounds[]): boolean {
  const left = x - width / 2;
  const right = x + width / 2;
  const top = y - height / 2;
  const bottom = y + height / 2;
  return left >= frame.left && right <= frame.right && top >= frame.top && bottom <= frame.bottom
    && reserved.every((box) => right <= box.left || left >= box.right || bottom <= box.top || top >= box.bottom);
}

/** Finds the closest clear slot by checking the preferred position and the edges of each obstruction. */
export function clearHudPosition(preferred: Point, size: Size, frame: Bounds, reserved: readonly Bounds[]): Point | undefined {
  const halfW = size.width / 2;
  const halfH = size.height / 2;
  const minX = frame.left + halfW;
  const maxX = frame.right - halfW;
  const minY = frame.top + halfH;
  const maxY = frame.bottom - halfH;
  const preferredFit = { x: clamp(preferred.x, minX, maxX), y: clamp(preferred.y, minY, maxY) };
  if (fits(preferredFit, size, frame, reserved)) return preferredFit;
  const xs = [preferredFit.x, minX, maxX];
  const ys = [preferredFit.y, minY, maxY];
  for (const box of reserved) {
    xs.push(box.left - GAP - halfW, box.right + GAP + halfW);
    ys.push(box.top - GAP - halfH, box.bottom + GAP + halfH);
  }
  let nearest: Point | undefined;
  let best = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      const distance = (x - preferred.x) ** 2 + (y - preferred.y) ** 2;
      if (distance >= best || !fits({ x, y }, size, frame, reserved)) continue;
      nearest = { x, y };
      best = distance;
    }
  }
  return nearest;
}

/** Try the four sides of the bubble before looking for a nearby clear slot. */
export function podLabelPosition(pod: Bounds, label: Size, frame: Bounds, reserved: readonly Bounds[]): Point | undefined {
  const halfW = label.width / 2;
  const halfH = label.height / 2;
  const x = clamp((pod.left + pod.right) / 2, frame.left + halfW, frame.right - halfW);
  const y = clamp((pod.top + pod.bottom) / 2, frame.top + halfH, frame.bottom - halfH);
  const below = { x, y: pod.bottom + GAP + halfH };
  const adjacent = [
    below,
    { x, y: pod.top - GAP - halfH },
    { x: pod.right + GAP + halfW, y },
    { x: pod.left - GAP - halfW, y },
  ].find((centre) => fits(centre, label, frame, reserved));
  return adjacent ?? clearHudPosition(below, label, frame, reserved);
}
