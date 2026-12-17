import Phaser from 'phaser';
import { arrivalsAt, type Walker } from './arrivals.ts';
import { boardingWalkers, type BoardingWalker } from './boarding.ts';
import { FRONT_ROW, activeSlot, crowdSlots } from './crowd.ts';
import { departurePose, ferryGeometry, FUNNEL, resultOffset, WHEELHOUSE } from './ferryGeometry.ts';
import { dockColumnAt, dockLayoutMetrics, type DockLayoutMetrics } from './input.ts';
import { medalFor, ROUTES, ROUTE_SYMBOLS, RUN_MS, type Ferry, type Route, type Sailing, type Shift, type Wharf } from './shift.ts';
import type { Say } from './strings.ts';
import type { TutorialBounds, TutorialStep } from './tutorial.ts';
import { TUNING } from './tuning.ts';

const INK = 0x173f40;
const PAPER = 0xfff1d2;
const SAND = 0xf1d7a8;
const TEAL = 0x137b7a;
const GOLD = 0xffcc54;
const CORAL = 0xdb644d;
const BRONZE = 0xd48a54;
const SILVER = 0xdce6e8;
const PLATINUM = 0xbad5ff;
const ROUTE_COLORS: Record<Route, number> = { triangle: 0x83dfb1, circle: 0xff9878, square: 0x94c9ff };
const SERIF = 'Georgia, serif';
const SANS = '"Trebuchet MS", system-ui, sans-serif';
const BADGE_RIM = 3.5;
const FERRY_BADGE = { x: -35, y: -5, radius: 19 };
const FERRY_RING = { x: 25, y: -6, radius: 24, stroke: 5 };
const SEAT_DOT = { y: 26, spacing: 8, size: 5 };

function seatDotX(seat: number, seats: number, portrait: boolean): number {
  return (seat - (seats - 1) / 2) * SEAT_DOT.spacing - (portrait && seats === 14 ? 2 : 0);
}

export function ferryDetails({ sailing, boarded }: Ferry, elapsed: number) {
  return {
    seats: sailing.seats,
    seconds: Math.ceil((sailing.leave - elapsed) / 1000),
    count: `${boarded}/${sailing.seats}`,
  };
}

export function forecastDetails(sailing: Sailing, elapsed: number) {
  return {
    route: ROUTE_SYMBOLS[sailing.route],
    seats: sailing.seats,
    seconds: Math.ceil((sailing.at - elapsed) / 1000),
  };
}

export function harborSize(viewWidth: number, viewHeight: number): { width: number; height: number } {
  const portrait = viewWidth < viewHeight;
  return portrait ? { width: 540, height: 840 } : { width: 960, height: 540 };
}

function badge(g: Phaser.GameObjects.Graphics, x: number, y: number, route: Route, r: number): void {
  g.fillStyle(INK);
  g.fillCircle(x, y, r + BADGE_RIM);
  g.fillStyle(ROUTE_COLORS[route]);
  g.fillCircle(x, y, r);
  g.fillStyle(INK);
  if (route === 'triangle') g.fillTriangle(x, y - r * 0.58, x - r * 0.59, y + r * 0.41, x + r * 0.59, y + r * 0.41);
  else if (route === 'circle') g.fillCircle(x, y, r * 0.47);
  else g.fillRect(x - r * 0.40, y - r * 0.40, r * 0.8, r * 0.8);
}

function person(g: Phaser.GameObjects.Graphics, x: number, y: number, route: Route, index: number, scale = 1): void {
  const coat = ROUTE_COLORS[route];
  g.fillStyle(INK, 0.15);
  g.fillEllipse(x + 2, y + 12 * scale, 23 * scale, 7 * scale);
  g.fillStyle(INK);
  g.fillRoundedRect(x - 8 * scale, y - 2 * scale, 16 * scale, 15 * scale, 5 * scale);
  g.fillStyle(coat);
  g.fillRoundedRect(x - 6 * scale, y - 1 * scale, 12 * scale, 11 * scale, 4 * scale);
  g.fillStyle(index % 3 === 0 ? 0xeab789 : index % 3 === 1 ? 0xa96b4b : 0xf8d5ad);
  g.fillCircle(x, y - 6 * scale, 6.5 * scale);
  g.fillStyle(INK);
  g.fillCircle(x + 2 * scale, y - 6 * scale, 1.1 * scale);
  g.fillStyle(index % 2 === 0 ? coat : INK);
  g.fillRoundedRect(x - 7 * scale, y - 13 * scale, 14 * scale, 5 * scale, 2 * scale);
}

// People on the pier are baked sprites: redrawing each as vectors every frame cost weak phones about 10%.
const PERSON = { width: 28, height: 32, x: 12, y: 15, resolution: 2, looks: 6 };

const personKey = (route: Route, look: number) => `harbor-person-${route}-${look}`;

function bakePeople(scene: Phaser.Scene): void {
  const { width, height, x, y, resolution, looks } = PERSON;
  const g = scene.make.graphics({}, false);
  for (const route of ROUTES) {
    for (let look = 0; look < looks; look++) {
      const key = personKey(route, look);
      if (scene.textures.exists(key)) continue;
      g.clear();
      person(g, x * resolution, y * resolution, route, look, resolution);
      g.generateTexture(key, width * resolution, height * resolution);
    }
  }
  g.destroy();
}

function crowdPoint(x: number, rowStart: number, slot: number, portrait: boolean) {
  return {
    x: x + (slot % 4 - 1.5) * (portrait ? 23 : 21),
    y: rowStart + Math.floor(slot / 4) * (portrait ? 24 : 19),
  };
}

export interface HarborRenderExtras {
  tutorialFerry?: Ferry;
  stamp?: { dock: number; at: number; first: boolean };
  arrival?: { dock: number; at: number };
  finishAge?: number;
  dailyLabel?: string;
  idle?: boolean;
}

export class HarborView {
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly crowdLayer: Phaser.GameObjects.Container;
  private readonly people: Phaser.GameObjects.Image[] = [];
  private peopleShown = 0;
  private readonly props: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly tagline: Phaser.GameObjects.Text;
  private readonly dockLabels: Phaser.GameObjects.Text[];
  private readonly shownWaiting: number[] = [];
  private readonly walkers: Walker[][] = [];
  private boarding: BoardingWalker[] = [];
  private readonly queueIconRight = [0, 0, 0];
  private readonly queueLabels: Phaser.GameObjects.Text[];
  private readonly overflowLabels: Phaser.GameObjects.Text[];
  private readonly sharedLabel: Phaser.GameObjects.Text;
  private readonly nextLabels: Phaser.GameObjects.Text[];
  private readonly departureStamps: Phaser.GameObjects.Text[];
  private readonly fullBadges: Phaser.GameObjects.Text[];
  private readonly boatClocks: Phaser.GameObjects.Text[];
  private readonly seatsLabels: Phaser.GameObjects.Text[];
  private readonly hint: Phaser.GameObjects.Text;
  private readonly feedback: Phaser.GameObjects.Text;
  private readonly shiftLabel: Phaser.GameObjects.Text;
  private readonly shiftClock: Phaser.GameObjects.Text;
  private readonly targetLabel: Phaser.GameObjects.Text;
  private readonly points: Phaser.GameObjects.Text;
  private readonly stamps: Phaser.GameObjects.Text;
  private frame: DockLayoutMetrics = dockLayoutMetrics(540, 840);
  private hull = ferryGeometry(this.frame.dockWidth);
  private chipWidthLimit = 158;

  private readonly scene: Phaser.Scene;
  private readonly say: Say;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(scene: Phaser.Scene, say: Say) {
    this.scene = scene;
    this.say = say;
    // Chinese characters need more pixels than capitals at the smallest sizes.
    const small = say('lang') === 'zh-TW' ? 14 : 11;
    this.backdrop = scene.add.graphics();
    bakePeople(scene);
    this.crowdLayer = scene.add.container();
    this.props = scene.add.graphics();
    this.title = this.text('Harbor Handoff', 44, '#173f40', SERIF).setOrigin(0, 0);
    this.tagline = this.text(say('hud.tagline'), 16, '#285654').setOrigin(0, 0);
    this.dockLabels = ROUTES.map(() => this.text('', 15, '#ffedc9'));
    this.queueLabels = ROUTES.map(() => this.text('', 16, '#173f40'));
    this.overflowLabels = ROUTES.map(() => this.text('', 14, '#173f40'));
    this.sharedLabel = this.text(say('dock.shared'), small, '#173f40').setVisible(false);
    this.nextLabels = ROUTES.map(() => this.text('', 15, '#ffedc9')
      .setBackgroundColor('#104d4d').setPadding(6, 3));
    this.departureStamps = ROUTES.map(() => this.text('', 22, '#173f40').setPadding(9, 4));
    this.fullBadges = ROUTES.map(() => this.text(say('ferry.full'), 13, '#ffcc54').setVisible(false));
    this.boatClocks = ROUTES.map(() => this.text('', 23, '#173f40'));
    // Phones scale the canvas to about 0.72, so this key cue stays at 17 units or more.
    this.seatsLabels = ROUTES.map(() => this.text('', 17, '#173f40').setPadding(7, 2));
    this.hint = this.text(say('hud.hint'), 20, '#173f40')
      .setBackgroundColor('#ffe28a').setPadding(12, 4);
    this.feedback = this.text('', 16, '#173f40').setBackgroundColor('#ffdf80').setPadding(10, 5);
    this.shiftLabel = this.text('', 15, '#a6d7c6');
    this.shiftClock = this.text('', 31, '#fff1d2');
    this.targetLabel = this.text('', small, '#a6d7c6');
    this.points = this.text('', 18, '#fff1d2');
    this.stamps = this.text('', 19, '#fff1d2');
  }

  get rail(): number { return this.frame.rail; }
  get metrics(): DockLayoutMetrics { return this.frame; }

  dockAt(x: number): number {
    return (x - this.frame.docks[0]) / this.frame.spacing;
  }

  dockColumnAt(x: number, y: number): number | null {
    return dockColumnAt(this.frame, x, y);
  }

  tutorialBounds(step: TutorialStep, dock: number, seats: number): TutorialBounds {
    const { docks, spacing, tapTop, tapBottom, fleetY, portrait } = this.frame;
    const center = docks[dock]!;
    if (step === 'dock') {
      return { x: center - spacing / 2, y: tapTop, width: spacing, height: tapBottom - tapTop };
    }
    if (step === 'ferry') {
      const badgeRadius = FERRY_BADGE.radius + BADGE_RIM;
      const ringRadius = FERRY_RING.radius + FERRY_RING.stroke / 2;
      const bounds = [
        this.seatsLabels[dock]!.getBounds(),
        this.boatClocks[dock]!.getBounds(),
        new Phaser.Geom.Rectangle(center + FERRY_BADGE.x - badgeRadius, fleetY + FERRY_BADGE.y - badgeRadius,
          2 * badgeRadius, 2 * badgeRadius),
        new Phaser.Geom.Rectangle(center + FERRY_RING.x - ringRadius, fleetY + FERRY_RING.y - ringRadius,
          2 * ringRadius, 2 * ringRadius),
        new Phaser.Geom.Rectangle(center + seatDotX(0, seats, portrait) - SEAT_DOT.size / 2, fleetY + SEAT_DOT.y,
          (seats - 1) * SEAT_DOT.spacing + SEAT_DOT.size, SEAT_DOT.size),
      ];
      const x = Math.min(...bounds.map(({ left }) => left)) - 5;
      const y = Math.min(...bounds.map(({ top }) => top)) - 5;
      const right = Math.max(...bounds.map((rect) => rect.right)) + 5;
      const bottom = Math.max(...bounds.map((rect) => rect.bottom)) + 5;
      return { x, y, width: right - x, height: bottom - y };
    }
    const label = step === 'next' ? this.nextLabels[dock]! : this.stamps;
    const { x, y, width, height } = label.getBounds();
    return { x: x - 5, y: y - 5, width: width + 10, height: height + 10 };
  }

  railX(position: number): number {
    return this.frame.docks[0] + this.frame.spacing * position;
  }

  resize(width: number, height: number): void {
    this.frame = dockLayoutMetrics(width, height);
    this.hull = ferryGeometry(this.frame.dockWidth);
    const canvasScale = this.scene.game.canvas.getBoundingClientRect().width / width;
    this.chipWidthLimit = Math.max(1, this.frame.spacing - (canvasScale > 0 ? Math.ceil(6 / canvasScale) : 10));
    const { portrait, shore, fleetY, docks } = this.frame;
    this.title.setPosition(25, portrait ? 27 : 17).setFontSize(portrait ? 38 : 46);
    this.tagline.setPosition(27, portrait ? 77 : 72);
    const foot = height - (portrait ? 91 : 43);
    const leftX = width * (portrait ? 0.21 : 0.23);
    this.shiftLabel.setPosition(width / 2, foot - 26);
    this.shiftClock.setPosition(width / 2, foot + 2);
    this.targetLabel.setPosition(leftX, foot - 25);
    this.points.setPosition(leftX, foot - 3).setFontSize(portrait ? 17 : 19);
    this.stamps.setPosition(width * (portrait ? 0.80 : 0.77), foot + 3);
    this.dockLabels.forEach((label, i) => label.setPosition(docks[i]!, shore - (portrait ? 131 : 104)));
    this.queueLabels.forEach((label, i) => label.setPosition(docks[i]!, shore - (portrait ? 107 : 83)));
    this.sharedLabel.setPosition((docks[0] + docks[1]) / 2, shore - (portrait ? 131 : 104));
    this.fullBadges.forEach((label, i) => label.setPosition(docks[i]! + 25, fleetY - 24));
    this.boatClocks.forEach((label, i) => label.setPosition(docks[i]! + FERRY_RING.x, fleetY + FERRY_RING.y));
    this.nextLabels.forEach((label, i) => label.setPosition(docks[i]!, shore - (portrait ? 218 : 174)));
    this.seatsLabels.forEach((label, i) => label.setPosition(docks[i]!, fleetY + (portrait ? 60 : 47)));
    this.drawBackdrop();
  }

  render(shift: Shift, wharf: Wharf, balance: number, showHint: boolean, extras: HarborRenderExtras = {}): void {
    const { width, height, shore, fleetY, docks, rail, portrait } = this.frame;
    const { say } = this;
    const g = this.props;
    g.clear();
    this.peopleShown = 0;
    const reduced = this.reducedMotion.matches;
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(shift.elapsed / (shift.rush ? 110 : 210));
    const shiftSeconds = Math.ceil((RUN_MS - shift.elapsed) / 1000);
    const clock = `${Math.floor(shiftSeconds / 60)}:${String(shiftSeconds % 60).padStart(2, '0')}`;
    const rushIn = shift.rushIn;
    const status = shift.rush ? say('hud.rush') : rushIn !== null ? say('hud.rushIn', { n: rushIn }) : say(`hud.wharf.${wharf}`);
    const showRush = shift.rush || rushIn !== null;
    this.shiftLabel.setText(showRush ? status : extras.dailyLabel ?? status)
      .setColor(showRush ? '#ffcc54' : '#a6d7c6');
    this.shiftClock.setText(clock).setVisible(!extras.idle).setColor(shift.rush ? '#ffcc54' : '#fff1d2');
    this.tagline.setText(extras.dailyLabel ?? say('hud.tagline')).setVisible(!showHint);
    if (shift.rush) {
      const panelY = height - (portrait ? 139 : 84);
      g.fillStyle(0x534431);
      g.fillRoundedRect(width * 0.06, panelY, width * 0.88, portrait ? 96 : 74, 16);
      g.lineStyle(3, GOLD, 0.65 + pulse * 0.35);
      g.strokeRoundedRect(width * 0.06, panelY, width * 0.88, portrait ? 96 : 74, 16);
    }
    this.stamps.setText(say('hud.stamps', { n: balance }));

    // Shift target & live medal progress in bottom-left HUD
    const targets = TUNING.targets[wharf];
    const currentMedal = medalFor(shift.score, targets);
    const goals = [
      { medal: 'bronze', value: targets.bronze, color: BRONZE },
      { medal: 'silver', value: targets.silver, color: SILVER },
      { medal: 'gold', value: targets.gold, color: GOLD },
      { medal: 'platinum', value: targets.platinum, color: PLATINUM },
    ] as const;
    const goal = goals.find(({ value }) => shift.score < value);
    const goalColor = { none: '#a6d7c6', bronze: '#f0b17a', silver: '#dce6e8', gold: '#ffcc54', platinum: '#bad5ff' };
    this.targetLabel.setText(goal ? say(`hud.goal.${goal.medal}`, { n: goal.value }) : say('hud.goal.done')).setColor(goalColor[currentMedal]);
    this.points.setText(goal ? say('hud.pointsOf', { score: shift.score, goal: goal.value }) : say('hud.points', { score: shift.score }));

    const foot = height - (portrait ? 91 : 43);
    const leftX = width * (portrait ? 0.21 : 0.23);
    const barW = portrait ? 114 : 156;
    const barX = leftX - barW / 2;
    const barY = foot + 14;
    const fillRatio = Math.min(1, shift.score / targets.platinum);
    g.fillStyle(0x0b3436);
    g.fillRoundedRect(barX, barY, barW, 8, 4);
    if (fillRatio > 0) {
      g.fillStyle(goals.find(({ medal }) => medal === currentMedal)?.color ?? 0x67c5ac);
      g.fillRoundedRect(barX, barY, Math.max(6, barW * fillRatio), 8, 4);
    }
    for (const m of goals) {
      const mx = barX + (m.value / targets.platinum) * barW;
      const reached = shift.score >= m.value;
      g.fillStyle(INK);
      g.fillCircle(mx, barY + 4, 5);
      g.fillStyle(reached ? m.color : 0x2c6462);
      g.fillCircle(mx, barY + 4, 3.3);
    }

    const isExpress = wharf === 'express';
    this.sharedLabel.setVisible(isExpress);
    if (isExpress) {
      const midX = (docks[0] + docks[1]) / 2;
      const laneY = shore - (portrait ? 131 : 104);
      g.lineStyle(4, ROUTE_COLORS.triangle, 0.85);
      g.lineBetween(docks[0] + 42, laneY, docks[1] - 42, laneY);
      g.fillStyle(ROUTE_COLORS.triangle);
      g.fillRoundedRect(midX - 36, laneY - 10, 72, 20, 8);
      g.lineStyle(2, INK);
      g.strokeRoundedRect(midX - 36, laneY - 10, 72, 20, 8);
    }

    const arrival = extras.arrival;
    const arrivalAge = arrival ? (shift.elapsed - arrival.at) / 220 : 1;
    const arrivalActive = !reduced && arrival !== undefined && arrivalAge >= 0 && arrivalAge < 1;

    const boarding = boardingWalkers(shift);
    const boardingRoute = shift.connectedDock === null ? null : shift.docks[shift.connectedDock]!.ferry?.sailing.route ?? null;
    const arrivals = arrivalsAt(shift);
    for (const [i, dock] of shift.docks.entries()) {
      const x = docks[i]!;
      const { queue, walkers } = arrivals[i]!;
      const crowd = ROUTES.reduce((sum, route) => sum + queue[route], 0);
      const next = shift.nextSailing(i);
      if (__GK_TEST_HOOKS__) {
        this.shownWaiting[i] = crowd;
        this.walkers[i] = reduced ? [] : walkers;
      }
      this.dockLabels[i]!.setText(isExpress && i === 1 ? say('dock.express') : say('dock.name', { n: i + 1 }));

      const isConnected = shift.connectedDock === i;
      const isTarget = shift.sliding && shift.targetDock === i;
      const labelBoxY = shore - (portrait ? 143 : 116);
      g.fillStyle(INK);
      g.fillRoundedRect(x - 42, labelBoxY, 84, 24, 7);
      if (isConnected) {
        g.lineStyle(3, GOLD, arrivalActive && arrival.dock === i ? 1 : 0.85);
        g.strokeRoundedRect(x - 44, labelBoxY - 2, 88, 28, 8);
      } else if (isTarget) {
        g.lineStyle(3, 0xffe28a, 0.55 + pulse * 0.45);
        g.strokeRoundedRect(x - 45, labelBoxY - 3, 90, 30, 9);
      }

      const presentRoutes = ROUTES.filter((route) => queue[route] > 0);
      const queueLabel = this.queueLabels[i]!;
      queueLabel.setText(say('dock.waiting', { n: crowd }));
      const iconWidth = 22;
      const iconStep = 23;
      const gap = 8;
      const badgeWidth = presentRoutes.length ? iconWidth + (presentRoutes.length - 1) * iconStep + gap : 0;
      queueLabel.setX(x + badgeWidth / 2);
      const left = x - (queueLabel.width + badgeWidth) / 2;
      if (__GK_TEST_HOOKS__) this.queueIconRight[i] = left + badgeWidth - gap;
      presentRoutes.forEach((route, idx) => {
        badge(g, left + iconWidth / 2 + idx * iconStep, queueLabel.y, route, 7.5);
      });

      const activeRoute = dock.ferry?.sailing.route ?? next?.route ?? null;
      const crossing = boarding.filter(({ source }) => source === i).length;
      const visibleCrowd = crowdSlots(queue, activeRoute, crossing, boardingRoute);
      const standing = visibleCrowd.filter(Boolean).length;
      const personScale = portrait ? 1 : 0.86;
      const rowStart = shore - (portrait ? 78 : 57);
      const rowStep = portrait ? 24 : 19;
      const hidden = crowd - crossing - standing;
      this.overflowLabels[i]!.setText(hidden > 0 ? (portrait ? `+${hidden}` : say('dock.more', { n: hidden })) : '')
        .setPosition(x + (portrait ? 62 : 76), rowStart + rowStep / 2);
      visibleCrowd.forEach((route, slot) => {
        if (!route) return;
        const point = crowdPoint(x, rowStart, slot, portrait);
        this.placePerson(point.x, point.y, route, slot, personScale);
      });
      if (!reduced) {
        const side = i === 0 ? -1 : 1;
        // Clear of the overflow label on the right of the crowd; dock 1 uses its free left side.
        const laneX = x + side * (portrait ? 84 : 114);
        for (const walker of walkers) {
          const others = crowd - queue[walker.route];
          const slot = activeSlot(walker.index);
          const visible = walker.index < FRONT_ROW || slot >= others;
          const end = visible
            ? crowdPoint(x, rowStart, slot, portrait)
            : { x: side === 1 ? laneX : x - 56, y: rowStart + rowStep / 2 };
          this.drawWalker(x, side, laneX, end, walker, visible ? slot : walker.index, personScale);
        }
      }

      this.nextLabels[i]!.setVisible(Boolean(next)).setText(next
        ? say('dock.next', forecastDetails(next, shift.elapsed))
        : '');
      this.fitChip(this.nextLabels[i]!);
      const leaving = dock.departing;
      const age = leaving ? shift.elapsed - leaving.at + (extras.finishAge ?? 0) : Infinity;
      // A boarding on the departure tick still has a ferry to explain.
      const tutorialFerry = extras.tutorialFerry?.sailing.dock === i ? extras.tutorialFerry : undefined;
      const showingDeparture = leaving !== null && age < TUNING.departureFeedbackMs && !tutorialFerry;
      const stamp = this.departureStamps[i]!.setVisible(showingDeparture);
      if (showingDeparture) {
        const short = leaving.sailing.seats - leaving.boarded;
        const streak = leaving.fillableOnArrival && leaving.fullStreak > 1 ? ` · ×${leaving.fullStreak}` : '';
        stamp.setText(short === 0 ? say('ferry.leftFull', { bonus: TUNING.fullBonus }) + streak
          : leaving.boarded === 0 ? say('ferry.missed') : say('ferry.short', { n: short }))
          .setBackgroundColor(short === 0 ? '#ffcc54' : '#f6e3bf')
          .setPosition(x, fleetY);
        if (!reduced && !dock.ferry) {
          const pose = departurePose(age, portrait);
          this.drawHull(leaving.sailing.route, x + pose.x, fleetY + pose.y, pose.alpha);
          // The result stays fully readable while the hull under it fades.
          const { dockWidth, spacing } = this.frame;
          stamp.setPosition(x + resultOffset(pose.x, stamp.width, dockWidth, spacing), fleetY + pose.y);
        }
      }

      const ferry = tutorialFerry ?? dock.ferry;
      const fill = ferry === dock.ferry ? shift.fillAt(i) : null;
      const isFull = ferry !== null && ferry.boarded === ferry.sailing.seats;
      this.fullBadges[i]!.setVisible(isFull);
      this.boatClocks[i]!.setVisible(ferry !== null);
      this.seatsLabels[i]!.setVisible(ferry !== null);
      if (ferry) {
        this.drawFerry(ferry, x, fleetY);
        const { leave, at } = ferry.sailing;
        const remaining = leave - shift.elapsed;
        const { seconds, count } = ferryDetails(ferry, shift.elapsed);
        this.boatClocks[i]!.setText(say(isFull ? 'ferry.clock' : 'ferry.clockInRing', { n: seconds }));
        this.boatClocks[i]!.setY(fleetY + (isFull ? 4 : FERRY_RING.y));
        const cue = !fill ? 'ferry.aboard' : fill.canFill ? 'ferry.canFill' : fill.tooFew ? 'ferry.tooFew' : 'ferry.tooLate';
        this.seatsLabels[i]!
          .setText(say(cue, { count }))
          .setColor(fill?.tooFew ? '#59326d' : fill && !fill.canFill ? '#902c24' : '#173f40')
          .setBackgroundColor(isFull ? '#ffcc54' : fill?.canFill ? '#c9f0d8' : fill?.tooFew ? '#efdcf4' : '#fbdcc9');
        this.fitChip(this.seatsLabels[i]!);
        if (!isFull) {
          const timerX = x + FERRY_RING.x;
          const timerY = fleetY + FERRY_RING.y;
          g.lineStyle(3, 0xb8b49c);
          g.strokeCircle(timerX, timerY, FERRY_RING.radius);
          if (fill) {
            g.lineStyle(FERRY_RING.stroke, fill.canFill ? 0x177d64 : fill.tooFew ? 0x78548b : 0xad392c);
            g.beginPath();
            g.arc(timerX, timerY, FERRY_RING.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining / (leave - at));
            g.strokePath();
          }
        }
      }
    }

    for (let i = this.peopleShown; i < this.people.length; i++) this.people[i]!.setVisible(false);

    const x = this.railX(shift.visualPosition);

    // Target dock marker & rail guide while sliding so "moving -> target" is unmistakable
    if (shift.sliding && shift.targetDock !== null) {
      const targetX = docks[shift.targetDock]!;
      const delta = targetX - x;
      if (Math.abs(delta) > 36) {
        const dir = Math.sign(delta);
        const startX = x + dir * 36;
        const endX = targetX - dir * 18;
        g.lineStyle(4, 0xffe28a, 0.5 + pulse * 0.4);
        g.lineBetween(startX, rail, endX, rail);
        g.fillStyle(0xffe28a, 0.7 + pulse * 0.3);
        const tipX = endX + dir * 4;
        g.fillTriangle(tipX, rail, tipX - dir * 9, rail - 6, tipX - dir * 9, rail + 6);
      }
      g.lineStyle(3, GOLD, 0.6 + pulse * 0.4);
      g.strokeCircle(targetX, rail, 16 + pulse * 4);
      g.fillStyle(GOLD, 0.25);
      g.fillCircle(targetX, rail, 14);
    }

    // Connected dock highlight & arrival snap ring
    if (shift.connectedDock !== null) {
      const dockX = docks[shift.connectedDock]!;
      g.lineStyle(3, GOLD, 0.9);
      g.strokeCircle(dockX, rail, 15);
      if (arrivalActive && arrival.dock === shift.connectedDock) {
        const snapRadius = 15 + arrivalAge * 22;
        g.lineStyle(3, 0xfff1bf, (1 - arrivalAge) * 0.95);
        g.strokeCircle(dockX, rail, snapRadius);
      }
    }

    // Motion streaks behind sliding gangway for a crisp sense of speed
    if (!reduced && shift.sliding && shift.slideDirection !== 0) {
      const dir = shift.slideDirection;
      const speed = Math.max(0.25, shift.slideSpeed);
      const streakScale = shift.slideMs <= TUNING.upgrades.gangway.values[2] ? 1.35 : 1;
      for (let s = 0; s < 3; s++) {
        const len = (40 + s * 22) * speed * streakScale;
        const sy = rail - 12 + s * 12;
        const sx = x - dir * (34 + s * 6);
        g.lineStyle(5 - s, 0xfff6dc, Math.min(1, (0.95 - s * 0.15) * (0.5 + speed * 0.5)));
        g.lineBetween(sx, sy, sx - dir * len, sy);
      }
    }

    const bounce = arrivalActive && arrival.dock === shift.connectedDock
      ? Math.sin(arrivalAge * Math.PI) * (1 - arrivalAge) * 8
      : 0;
    this.drawGangway(x, rail, shift.connectedDock !== null, showHint, pulse, bounce, shift.sliding, shift.lanes);

    if (boardingRoute) {
      const walkSpan = Math.max(36, (fleetY - 42) - (rail + 10));
      for (const { seat, progress } of boarding) {
        const lane = shift.lanes === 2 ? (seat % 2 ? 13 : -13) : 0;
        const bob = reduced ? 0 : Math.sin(progress * 30) * 2;
        person(g, x + lane, rail + 10 + progress * walkSpan + bob, boardingRoute, seat);
      }
    }
    if (__GK_TEST_HOOKS__) this.boarding = boarding;

    // Over the water: people walking in fill the pier above from the first second.
    const hintX = portrait ? Math.min(width - 124, Math.max(124, x + 46)) : x;
    this.hint.setPosition(hintX, rail + (portrait ? 50 : 42)).setVisible(showHint && shift.connectedDock === null);
    if (showHint) {
      g.fillStyle(0xffe28a);
      g.fillTriangle(x - 8, rail - (portrait ? 38 : 26), x + 8, rail - (portrait ? 38 : 26), x, rail - 20);
      const targetDock = shift.docks.findIndex((dock) => dock.ferry !== null);
      if (targetDock >= 0) {
        const targetX = docks[targetDock]!;
        g.lineStyle(3, 0xffe28a, 0.55 + pulse * 0.45);
        g.strokeCircle(targetX, rail, 15 + pulse * 5);
        const delta = targetX - x;
        if (Math.abs(delta) > 48) {
          const dir = Math.sign(delta);
          const startX = x + dir * 36;
          const endX = targetX - dir * 23;
          const nudge = dir * (pulse * 4);
          g.lineStyle(4, 0xffe28a, 0.65 + pulse * 0.35);
          g.lineBetween(startX, rail, endX + nudge, rail);
          g.fillStyle(0xffe28a, 0.75 + pulse * 0.25);
          const tipX = endX + nudge + dir * 5;
          g.fillTriangle(tipX, rail, tipX - dir * 10, rail - 7, tipX - dir * 10, rail + 7);
        }
      }
    }
    const stamp = extras.stamp;
    const stampAge = stamp ? (shift.elapsed - stamp.at) / 1050 : 1;
    const showStamp = stamp !== undefined && stampAge < 1 && !this.departureStamps[stamp.dock]?.visible;
    this.feedback.setVisible(showStamp);
    if (showStamp) {
      this.feedback.setText(say(stamp.first ? 'ferry.firstBoarded' : 'ferry.boarded'))
        .setPosition(docks[stamp.dock]!, shore + 36 - (reduced ? 0 : stampAge * 14))
        .setAngle(-7);
    }
  }

  private fitChip(chip: Phaser.GameObjects.Text): void {
    const scale = this.frame.portrait ? Math.min(1, this.chipWidthLimit / Math.max(1, chip.width)) : 1;
    chip.setScale(scale, 1);
  }

  feedbackState() {
    const visibleText = (label: Phaser.GameObjects.Text) => label.visible ? label.text : '';
    const labels = this.scene.children.list.filter((child): child is Phaser.GameObjects.Text =>
      child instanceof Phaser.GameObjects.Text && child.visible && child.text !== '');
    return {
      labels: labels.map((label) => {
        const { left, right, top, bottom } = label.getBounds();
        return { text: label.text, left, right, top, bottom };
      }),
      shownWaiting: this.shownWaiting,
      walkers: this.walkers,
      boardingWalkers: this.boarding,
      fillCues: this.seatsLabels.map(visibleText),
      queueIconGaps: this.queueLabels.map((label, i) => label.getLeftCenter().x - this.queueIconRight[i]!),
      cueWidths: this.seatsLabels.map((chip) => chip.displayWidth),
      forecastWidths: this.nextLabels.map((chip) => chip.displayWidth),
      cueSize: Number.parseFloat(this.seatsLabels[0]!.style.fontSize as string),
      crowdOverflow: this.overflowLabels.map(visibleText),
      forecasts: this.nextLabels.map(visibleText),
      departureStamps: this.departureStamps.map(visibleText),
      dockClocks: this.boatClocks.map(visibleText),
      rushLabel: this.shiftLabel.text,
      pointsLabel: this.points.text,
      reducedMotion: this.reducedMotion.matches,
    };
  }

  private text(value: string, size: number, color: string, family = SANS): Phaser.GameObjects.Text {
    return this.scene.add.text(0, 0, value, {
      fontFamily: family, fontSize: size, color, fontStyle: 'bold', align: 'center',
    }).setOrigin(0.5).setResolution(2);
  }

  private drawBackdrop(): void {
    const { width, height, shore, rail, portrait, docks } = this.frame;
    const g = this.backdrop;
    g.clear();
    g.fillStyle(SAND);
    g.fillRect(0, 0, width, height);
    g.fillStyle(TEAL);
    g.fillRect(0, shore, width, height - shore);
    g.fillStyle(0x439e90);
    g.fillRect(0, shore + 5, width, 26);
    g.fillStyle(PAPER);
    g.fillRect(0, 0, width, portrait ? 113 : 102);
    g.lineStyle(2, 0xcfb78b);
    g.lineBetween(0, portrait ? 112 : 102, width, portrait ? 112 : 102);

    for (let i = 0; i < 39; i++) {
      const x = (i * 109 + 37) % width;
      const y = shore + 42 + ((i * 37) % (height - shore - 49));
      g.lineStyle(2, 0xa4dbbf, i % 3 === 0 ? 0.55 : 0.29);
      g.lineBetween(x, y, x + 9 + (i * 7) % 25, y - 2);
    }
    for (const [i, x] of docks.entries()) {
      const scale = portrait ? 1.25 : 0.83;
      const houseY = shore - (portrait ? 153 : 120);
      this.house(g, x - 27 * scale, houseY, scale, i === 1 ? 0xc45342 : CORAL);
      this.house(g, x + 24 * scale, houseY + 2, scale * 0.7, i === 2 ? 0x9b4b41 : 0xb45b42);
      g.fillStyle(INK, 0.21);
      g.fillRoundedRect(x - 39, shore - 21, 86, 62, 9);
      g.fillStyle(0xcc9d67);
      g.fillRoundedRect(x - 43, shore - 24, 86, 59, 9);
      g.lineStyle(2, 0xaa774d);
      for (let post = -27; post <= 27; post += 18) g.lineBetween(x + post, shore - 15, x + post, shore + 30);
    }

    g.lineStyle(8, 0xac814f);
    g.lineBetween(docks[0] - 17, rail, docks[2] + 17, rail);
    g.lineStyle(2, 0xffedc9);
    g.lineBetween(docks[0] - 17, rail - 3, docks[2] + 17, rail - 3);
    // Subtle off-dock rest bumper where the gangway starts parked.
    const parkX = this.railX(TUNING.parkedPosition);
    g.fillStyle(0x7c5a34);
    g.fillRoundedRect(parkX - 6, rail - 8, 12, 16, 4);
    for (const x of docks) {
      g.fillStyle(INK);
      g.fillCircle(x, rail, 12);
      g.fillStyle(PAPER);
      g.fillCircle(x, rail, 7);
    }

    const panelY = height - (portrait ? 139 : 84);
    g.fillStyle(0x104d4d);
    g.fillRoundedRect(width * 0.06, panelY, width * 0.88, portrait ? 96 : 74, 16);
    g.lineStyle(2, 0x6bb9a4, 0.7);
    g.strokeRoundedRect(width * 0.06, panelY, width * 0.88, portrait ? 96 : 74, 16);
  }

  private placePerson(x: number, y: number, route: Route, index: number, scale: number): void {
    const i = this.peopleShown++;
    let image = this.people[i];
    if (!image) {
      image = this.scene.add.image(0, 0, personKey(route, 0)).setOrigin(PERSON.x / PERSON.width, PERSON.y / PERSON.height);
      this.people.push(image);
      this.crowdLayer.add(image);
    }
    image.setTexture(personKey(route, index % PERSON.looks)).setPosition(x, y).setScale(scale / PERSON.resolution).setVisible(true);
  }

  private drawWalker(
    x: number, side: -1 | 1, laneX: number, end: { x: number; y: number }, walker: Walker, index: number, scale: number,
  ): void {
    const { portrait, shore } = this.frame;
    const houseScale = portrait ? 1.25 : 0.83;
    const doorX = x + (side === -1 ? -31 : 21.2) * houseScale;
    const doorY = shore - (portrait ? 153 : 120) + (side === -1 ? 0 : 2);
    const { progress } = walker;
    const across = Math.min(1, progress / 0.32);
    const down = Phaser.Math.Clamp((progress - 0.32) / 0.38, 0, 1);
    const into = Phaser.Math.Clamp((progress - 0.7) / 0.3, 0, 1);
    const bob = Math.sin(progress * Math.PI * 8) ** 2 * 2;
    this.placePerson(Phaser.Math.Linear(Phaser.Math.Linear(doorX, laneX, across), end.x, into),
      Phaser.Math.Linear(doorY, end.y, down) - bob, walker.route, index, scale);
  }

  private house(g: Phaser.GameObjects.Graphics, x: number, base: number, s: number, roof: number): void {
    g.fillStyle(INK, 0.14);
    g.fillEllipse(x + 7 * s, base + 2, 69 * s, 16 * s);
    g.fillStyle(0xd7b786);
    g.fillRect(x - 18 * s, base - 37 * s, 44 * s, 38 * s);
    g.fillStyle(PAPER);
    g.fillRect(x - 26 * s, base - 39 * s, 44 * s, 38 * s);
    g.fillStyle(roof);
    g.fillTriangle(x - 32 * s, base - 36 * s, x - 6 * s, base - 66 * s, x + 24 * s, base - 36 * s);
    g.fillStyle(INK, 0.75);
    g.fillRoundedRect(x - 10 * s, base - 18 * s, 12 * s, 17 * s, 2 * s);
    for (const dx of [-20, 8]) g.fillRect(x + dx * s, base - 30 * s, 5 * s, 8 * s);
  }

  private fillHullPath(points: typeof this.hull.rim, x: number, y: number): void {
    const g = this.props;
    const first = points[0]!;
    g.beginPath();
    g.moveTo(x + first.x, y + first.y);
    for (let i = 1; i < points.length; i++) {
      const point = points[i]!;
      g.lineTo(x + point.x, y + point.y);
    }
    g.closePath();
    g.fillPath();
  }

  private drawHull(route: Route, x: number, y: number, alpha: number): void {
    const g = this.props;
    const { rim, fill, ring } = this.hull;
    g.fillStyle(INK, alpha * 0.18);
    this.fillHullPath(rim, x + 4, y + 9);
    g.fillStyle(INK, alpha);
    g.fillRoundedRect(x + FUNNEL.x, y + FUNNEL.y, FUNNEL.width, FUNNEL.height, 2);
    g.fillStyle(CORAL, alpha);
    g.fillRect(x + FUNNEL.x + 2.5, y + FUNNEL.y + 2.5, 8, 9);
    g.fillStyle(INK, alpha);
    g.fillRoundedRect(x + WHEELHOUSE.x, y + WHEELHOUSE.y, WHEELHOUSE.width, WHEELHOUSE.height, 4);
    g.fillStyle(PAPER, alpha);
    g.fillRoundedRect(x + WHEELHOUSE.x + 3, y + WHEELHOUSE.y + 3, 22, 13, 2);
    g.fillStyle(INK, alpha);
    this.fillHullPath(alpha < 1 ? ring : rim, x, y);
    g.fillStyle(ROUTE_COLORS[route], alpha);
    this.fillHullPath(fill, x, y);
  }

  private drawFerry(ferry: Ferry, x: number, y: number): void {
    const g = this.props;
    const { route, seats } = ferry.sailing;
    this.drawHull(route, x, y, 1);
    g.fillStyle(PAPER);
    g.fillRoundedRect(x - 9, y - 34, 69, 57, 12);
    if (ferry.boarded >= seats) {
      g.fillStyle(INK);
      g.fillRoundedRect(x - 1, y - 33, 52, 18, 8);
      g.lineStyle(2, GOLD);
      g.strokeRoundedRect(x - 1, y - 33, 52, 18, 8);
    }
    for (let seat = 0; seat < seats; seat++) {
      const sx = x + seatDotX(seat, seats, this.frame.portrait);
      g.fillStyle(seat < ferry.boarded ? INK : 0xffffff, seat < ferry.boarded ? 1 : 0.65);
      g.fillRoundedRect(sx - SEAT_DOT.size / 2, y + SEAT_DOT.y, SEAT_DOT.size, SEAT_DOT.size, 1);
    }
    badge(g, x + FERRY_BADGE.x, y + FERRY_BADGE.y, route, FERRY_BADGE.radius);
  }

  private drawGangway(
    x: number,
    y: number,
    secured: boolean,
    hint: boolean,
    pulse: number,
    bounce: number,
    sliding: boolean,
    lanes: number,
  ): void {
    const g = this.props;
    // Lower cleanly to the ferry gunwale when secured; clearly retract above the water when parked/lifted/sliding
    // so "no boarding while moving" reads at a glance.
    const handleY = secured ? y : y - 5;
    const plankTop = handleY - 10;
    const plankBottom = secured ? this.frame.fleetY - 37 + bounce : handleY + 24;
    const plankHeight = Math.max(28, plankBottom - plankTop);
    const shadowOffset = secured ? 4 : 11;
    const halfWidth = lanes === 2 ? 36 : 26;
    g.fillStyle(INK, secured ? 0.24 : 0.16);
    g.fillRoundedRect(x - halfWidth + 2, plankTop + shadowOffset, halfWidth * 2, plankHeight + 2, 10);
    g.fillStyle(INK);
    g.fillRoundedRect(x - halfWidth, plankTop, halfWidth * 2, plankHeight, 10);
    g.fillStyle(secured ? GOLD : 0xffe6a6);
    g.fillRoundedRect(x - halfWidth + 5, plankTop + 4, (halfWidth - 5) * 2, plankHeight - 8, 8);
    g.lineStyle(2, secured ? 0xb78236 : 0xc99c58);
    if (secured) {
      for (let yy = handleY + 20; yy < plankBottom - 8; yy += 11) g.lineBetween(x - halfWidth + 9, yy, x + halfWidth - 9, yy);
      if (lanes === 2) g.lineBetween(x, handleY + 19, x, plankBottom - 6);
      // Latch clasps on pier edge showing docked state
      g.fillStyle(INK);
      g.fillRoundedRect(x - 30, handleY + 12, 8, 10, 3);
      g.fillRoundedRect(x + 22, handleY + 12, 8, 10, 3);
    } else {
      // Folded/raised lip edge
      g.lineBetween(x - 15, plankBottom - 10, x + 15, plankBottom - 10);
    }
    const handleScale = 1 + (bounce > 0 ? bounce * 0.012 : 0);
    const hw = 64 * handleScale;
    const hh = 34 * handleScale;
    g.fillStyle(INK);
    g.fillRoundedRect(x - hw / 2, handleY - hh / 2 - 1, hw, hh, 12);
    g.fillStyle(sliding ? 0xffe28a : GOLD);
    g.fillRoundedRect(x - (hw - 8) / 2, handleY - (hh - 8) / 2 - 1, hw - 8, hh - 8, 9);
    if (hint) {
      g.lineStyle(3, 0xfff1bf, 0.55 + pulse * 0.45);
      g.strokeRoundedRect(x - 33 - pulse * 2, handleY - 19 - pulse * 2, 66 + pulse * 4, 37 + pulse * 4, 13);
    }
    g.fillStyle(INK);
    g.fillTriangle(x - 19, handleY, x - 11, handleY - 6, x - 11, handleY + 6);
    g.fillTriangle(x + 19, handleY, x + 11, handleY - 6, x + 11, handleY + 6);
    g.lineStyle(3, INK);
    g.lineBetween(x, handleY - 7, x, handleY + 6);
  }
}
