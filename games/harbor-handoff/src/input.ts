export interface DockLayoutMetrics {
  width: number;
  height: number;
  portrait: boolean;
  spacing: number;
  shore: number;
  rail: number;
  fleetY: number;
  dockWidth: number;
  docks: [number, number, number];
  tapTop: number;
  tapBottom: number;
}

export function dockLayoutMetrics(width: number, height: number): DockLayoutMetrics {
  const portrait = height > width;
  const spacing = portrait ? 168 : 258;
  const shore = portrait ? 436 : 294;
  return {
    width,
    height,
    portrait,
    spacing,
    shore,
    rail: shore - 10,
    fleetY: shore + (portrait ? 133 : 102),
    dockWidth: portrait ? 143 : 172,
    docks: [width / 2 - spacing, width / 2, width / 2 + spacing],
    tapTop: portrait ? 114 : 104,
    tapBottom: height - (portrait ? 139 : 84),
  };
}

export function dockColumnAt(metrics: DockLayoutMetrics, x: number, y: number): number | null {
  if (y < metrics.tapTop || y > metrics.tapBottom) return null;
  const minX = metrics.docks[0] - metrics.spacing / 2;
  const maxX = metrics.docks[2] + metrics.spacing / 2;
  if (x < minX || x > maxX) return null;
  const index = Math.round((x - metrics.docks[0]) / metrics.spacing);
  return Math.max(0, Math.min(2, index));
}

export interface InputContext {
  handleX: number;
  railY: number;
  position: number;
  dockAt(x: number): number;
  dockColumnAt(x: number, y: number): number | null;
}

export type InputAction =
  | { type: 'none' }
  | { type: 'dragStart' }
  | { type: 'dragMove'; target: number }
  | { type: 'dragEnd'; dock: number }
  | { type: 'dragCancel' }
  | { type: 'tap'; dock: number };

const HANDLE_HIT_X = 38;
const HANDLE_HIT_Y = 36;
const TAP_SLOP = 20;

type ActivePointer =
  | { mode: 'drag'; id: number; offset: number; target: number }
  | { mode: 'tap'; id: number; dock: number; startX: number; startY: number; cancelled: boolean };

export class GangwayInput {
  private pointer?: ActivePointer;

  get activeId(): number | null {
    return this.pointer ? this.pointer.id : null;
  }

  get dragging(): boolean {
    return this.pointer?.mode === 'drag';
  }

  down(id: number, x: number, y: number, ctx: InputContext): InputAction {
    if (this.pointer) return { type: 'none' };
    if (Math.abs(x - ctx.handleX) <= HANDLE_HIT_X && Math.abs(y - ctx.railY) <= HANDLE_HIT_Y) {
      this.pointer = { mode: 'drag', id, offset: x - ctx.handleX, target: ctx.position };
      return { type: 'dragStart' };
    }
    const dock = ctx.dockColumnAt(x, y);
    if (dock !== null) {
      this.pointer = { mode: 'tap', id, dock, startX: x, startY: y, cancelled: false };
    }
    return { type: 'none' };
  }

  move(id: number, x: number, y: number, ctx: InputContext): InputAction {
    if (!this.pointer || this.pointer.id !== id) return { type: 'none' };
    if (this.pointer.mode === 'drag') {
      const target = Math.max(0, Math.min(2, ctx.dockAt(x - this.pointer.offset)));
      this.pointer.target = target;
      return { type: 'dragMove', target };
    }
    if (!this.pointer.cancelled && Math.hypot(x - this.pointer.startX, y - this.pointer.startY) > TAP_SLOP) {
      this.pointer.cancelled = true;
    }
    return { type: 'none' };
  }

  up(id: number, x: number, y: number, ctx: InputContext): InputAction {
    if (!this.pointer || this.pointer.id !== id) return { type: 'none' };
    const active = this.pointer;
    if (active.mode === 'drag') {
      const target = Math.max(0, Math.min(2, ctx.dockAt(x - active.offset)));
      this.pointer = undefined;
      return { type: 'dragEnd', dock: Math.round(target) };
    }
    this.pointer = undefined;
    if (active.cancelled || Math.hypot(x - active.startX, y - active.startY) > TAP_SLOP) {
      return { type: 'none' };
    }
    const dock = ctx.dockColumnAt(x, y);
    return dock === null ? { type: 'none' } : { type: 'tap', dock };
  }

  cancel(id?: number): InputAction {
    if (!this.pointer || (id !== undefined && this.pointer.id !== id)) return { type: 'none' };
    const wasDrag = this.pointer.mode === 'drag';
    this.pointer = undefined;
    return wasDrag ? { type: 'dragCancel' } : { type: 'none' };
  }
}
