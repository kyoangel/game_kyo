import Phaser from 'phaser';
import { ROUTES, RUN_MS, type Ferry, type Route, type Shift, type Wharf, WHARF_NAMES } from './shift.ts';

const INK = 0x173f40;
const PAPER = 0xfff1d2;
const SAND = 0xf1d7a8;
const TEAL = 0x137b7a;
const GOLD = 0xffcc54;
const CORAL = 0xdb644d;
const ROUTE_COLORS: Record<Route, number> = { triangle: 0x83dfb1, circle: 0xff9878, square: 0x94c9ff };
const SERIF = 'Georgia, serif';
const SANS = '"Trebuchet MS", system-ui, sans-serif';

export function harborSize(viewWidth: number, viewHeight: number): { width: number; height: number } {
  const portrait = viewWidth < viewHeight;
  return portrait ? { width: 540, height: 840 } : { width: 960, height: 540 };
}

function layout(width: number, height: number) {
  const portrait = height > width;
  const spacing = portrait ? 168 : 258;
  const shore = portrait ? 436 : 294;
  return {
    width, height, portrait, spacing, shore,
    rail: shore - 10,
    fleetY: shore + (portrait ? 133 : 102),
    dockWidth: portrait ? 143 : 172,
    docks: [width / 2 - spacing, width / 2, width / 2 + spacing],
  };
}

function badge(g: Phaser.GameObjects.Graphics, x: number, y: number, route: Route, r: number): void {
  g.fillStyle(INK);
  g.fillCircle(x, y, r + 4);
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

export class HarborView {
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly props: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly tagline: Phaser.GameObjects.Text;
  private readonly dockLabels: Phaser.GameObjects.Text[];
  private readonly queueLabels: Phaser.GameObjects.Text[];
  private readonly departureLabels: Phaser.GameObjects.Text[];
  private readonly boatClocks: Phaser.GameObjects.Text[];
  private readonly seatsLabels: Phaser.GameObjects.Text[];
  private readonly hint: Phaser.GameObjects.Text;
  private readonly feedback: Phaser.GameObjects.Text;
  private readonly shiftLabel: Phaser.GameObjects.Text;
  private readonly shiftClock: Phaser.GameObjects.Text;
  private readonly delivered: Phaser.GameObjects.Text;
  private readonly stamps: Phaser.GameObjects.Text;
  private frame = layout(540, 840);

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.backdrop = scene.add.graphics();
    this.props = scene.add.graphics();
    this.title = this.text('Harbor Handoff', 44, '#173f40', SERIF).setOrigin(0, 0);
    this.tagline = this.text('ONE GANGWAY  /  TIMED DEPARTURES', 16, '#285654').setOrigin(0, 0);
    this.dockLabels = ROUTES.map((_, i) => this.text(`DOCK 0${i + 1}`, 15, '#ffedc9'));
    this.queueLabels = ROUTES.map(() => this.text('', 17, '#173f40'));
    this.departureLabels = ROUTES.map(() => this.text('DEPARTS IN', 11, '#173f40'));
    this.boatClocks = ROUTES.map(() => this.text('', 27, '#173f40'));
    this.seatsLabels = ROUTES.map(() => this.text('', 15, '#ffedc9'));
    this.hint = this.text('Drag to board', 22, '#173f40')
      .setBackgroundColor('#ffe28a').setPadding(13, 7);
    this.feedback = this.text('', 16, '#173f40').setBackgroundColor('#ffdf80').setPadding(10, 5);
    this.shiftLabel = this.text('', 15, '#a6d7c6');
    this.shiftClock = this.text('', 31, '#fff1d2');
    this.delivered = this.text('', 19, '#fff1d2');
    this.stamps = this.text('', 19, '#fff1d2');
  }

  get rail(): number { return this.frame.rail; }

  dockAt(x: number): number {
    return (x - this.frame.docks[0]!) / this.frame.spacing;
  }

  railX(position: number): number {
    return this.frame.docks[0]! + this.frame.spacing * position;
  }

  resize(width: number, height: number): void {
    this.frame = layout(width, height);
    const { portrait, shore, fleetY, docks } = this.frame;
    this.title.setPosition(25, portrait ? 27 : 17).setFontSize(portrait ? 38 : 46);
    this.tagline.setPosition(27, portrait ? 77 : 72);
    const foot = height - (portrait ? 91 : 43);
    this.shiftLabel.setPosition(width / 2, foot - 26);
    this.shiftClock.setPosition(width / 2, foot + 2);
    this.delivered.setPosition(width * (portrait ? 0.20 : 0.25), foot + 3);
    this.stamps.setPosition(width * (portrait ? 0.80 : 0.75), foot + 3);
    this.dockLabels.forEach((label, i) => label.setPosition(docks[i]!, shore - (portrait ? 131 : 101)));
    this.queueLabels.forEach((label, i) => label.setPosition(docks[i]!, shore - (portrait ? 107 : 80)));
    this.departureLabels.forEach((label, i) => label.setPosition(docks[i]! + 22, fleetY - 22));
    this.boatClocks.forEach((label, i) => label.setPosition(docks[i]! + 22, fleetY + 1));
    this.seatsLabels.forEach((label, i) => label.setPosition(docks[i]!, fleetY + (portrait ? 58 : 51)));
    this.drawBackdrop();
  }

  render(shift: Shift, wharf: Wharf, balance: number, showHint: boolean, stamp?: { dock: number; at: number; first: boolean }): void {
    const { shore, fleetY, docks, rail, portrait } = this.frame;
    const g = this.props;
    g.clear();
    const shiftSeconds = Math.ceil((RUN_MS - shift.elapsed) / 1000);
    const clock = `${Math.floor(shiftSeconds / 60)}:${String(shiftSeconds % 60).padStart(2, '0')}`;
    this.shiftLabel.setText(shift.rush ? 'DEPARTURE RUSH' : WHARF_NAMES[wharf].toUpperCase())
      .setColor(shift.rush ? '#ffcc54' : '#a6d7c6');
    this.shiftClock.setText(clock);
    this.delivered.setText(`${shift.delivered} delivered`);
    this.stamps.setText(`${balance} stamps`);

    for (const [i, dock] of shift.docks.entries()) {
      const x = docks[i]!;
      const crowd = ROUTES.reduce((sum, route) => sum + dock.queue[route], 0);
      this.dockLabels[i]!.setText(wharf === 'express' && i === 1 ? 'EXPRESS' : `DOCK 0${i + 1}`);
      const queueLabel = this.queueLabels[i]!;
      queueLabel.setText(`${crowd} waiting`).setX(x + (crowd ? 12 : 0));
      const waitingRoute = ROUTES.find((route) => dock.queue[route] > 0);
      if (waitingRoute) badge(g, x - 42, queueLabel.y, waitingRoute, 9);
      let shown = 0;
      for (const route of ROUTES) {
        const crossing = shift.connectedDock === i && shift.boardingProgress > 0 && dock.ferry?.sailing.route === route;
        for (let j = Number(crossing); j < dock.queue[route] && shown < 8; j++, shown++) {
          const dx = x + (shown % 4 - 1.5) * 23;
          const dy = shore - (portrait ? 72 : 50) + Math.floor(shown / 4) * 25;
          person(g, dx, dy, route, shown);
        }
      }
      if (dock.ferry) this.drawFerry(dock.ferry, x, fleetY);
      const leaving = dock.departing;
      if (!dock.ferry && leaving) {
        const time = (shift.elapsed - leaving.sailing.leave) / 940;
        if (time < 1) this.drawFerry(leaving, x + time * 90, fleetY + time * 95, 1 - time);
      }
      const seconds = Math.ceil(((dock.ferry?.sailing.leave ?? shift.elapsed) - shift.elapsed) / 1000);
      this.departureLabels[i]!.setVisible(dock.ferry !== null);
      this.boatClocks[i]!.setVisible(dock.ferry !== null).setText(`${seconds}s`)
        .setColor(seconds <= 5 ? '#9d3027' : '#173f40');
      this.seatsLabels[i]!.setVisible(dock.ferry !== null).setText(dock.ferry ? `${dock.ferry.boarded} / ${dock.ferry.sailing.seats} aboard` : '');
    }

    const x = this.railX(shift.position);
    this.drawGangway(x, rail, shift.connectedDock !== null, showHint);
    if (shift.connectedDock !== null && shift.boardingProgress > 0) {
      const ferry = shift.docks[shift.connectedDock]?.ferry;
      if (ferry) {
        const t = shift.boardingProgress;
        person(g, x, rail + 3 + t * 92 + Math.sin(t * 30) * 2, ferry.sailing.route, ferry.boarded);
      }
    }

    this.hint.setPosition(x, rail - (portrait ? 64 : 41)).setVisible(showHint);
    if (showHint) {
      if (shift.docks[0]?.ferry) {
        g.lineStyle(3, 0xffe28a);
        g.strokeCircle(docks[0]!, rail, 16);
      }
      g.fillStyle(0xffe28a);
      g.fillTriangle(x - 8, rail - 28, x + 8, rail - 28, x, rail - 19);
    }
    const stampAge = stamp ? (shift.elapsed - stamp.at) / 1050 : 1;
    this.feedback.setVisible(stampAge < 1);
    if (stamp && stampAge < 1) {
      this.feedback.setText(stamp.first ? 'TICKET STAMPED' : '+1 BOARDED')
        .setPosition(docks[stamp.dock]!, shore + 40 - stampAge * 14)
        .setAngle(-7);
    }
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
      const houseY = shore - (portrait ? 153 : 117);
      this.house(g, x - 27 * scale, houseY, scale, i === 1 ? 0xc45342 : CORAL);
      this.house(g, x + 24 * scale, houseY + 2, scale * 0.7, i === 2 ? 0x9b4b41 : 0xb45b42);
      g.fillStyle(INK, 0.21);
      g.fillRoundedRect(x - 39, shore - 21, 86, 62, 9);
      g.fillStyle(0xcc9d67);
      g.fillRoundedRect(x - 43, shore - 24, 86, 59, 9);
      g.lineStyle(2, 0xaa774d);
      for (let post = -27; post <= 27; post += 18) g.lineBetween(x + post, shore - 15, x + post, shore + 30);
      g.fillStyle(INK);
      g.fillRoundedRect(x - 42, shore - (portrait ? 143 : 113), 84, 24, 7);
    }

    g.lineStyle(8, 0xac814f);
    g.lineBetween(docks[0]! - 17, rail, docks[2]! + 17, rail);
    g.lineStyle(2, 0xffedc9);
    g.lineBetween(docks[0]! - 17, rail - 3, docks[2]! + 17, rail - 3);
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

  private drawFerry(ferry: Ferry, x: number, y: number, alpha = 1): void {
    const g = this.props;
    const width = this.frame.dockWidth;
    const route = ferry.sailing.route;
    g.fillStyle(INK, 0.18 * alpha);
    g.fillRoundedRect(x - width / 2 + 4, y - 30, width, 80, 36);
    g.fillStyle(INK, alpha);
    g.fillRoundedRect(x - width / 2, y - 41, width, 83, 36);
    g.fillStyle(ROUTE_COLORS[route], alpha);
    g.fillRoundedRect(x - width / 2 + 4, y - 38, width - 8, 72, 33);
    g.fillStyle(PAPER, alpha);
    g.fillRoundedRect(x - 9, y - 32, 63, 54, 12);
    g.fillStyle(INK, alpha);
    for (let seat = 0; seat < ferry.sailing.seats; seat++) {
      const sx = x + (seat - (ferry.sailing.seats - 1) / 2) * 8;
      g.fillStyle(seat < ferry.boarded ? INK : 0xffffff, (seat < ferry.boarded ? 1 : 0.65) * alpha);
      g.fillRoundedRect(sx - 2.5, y + 26, 5, 5, 1);
    }
    if (alpha === 1) badge(g, x - 35, y - 5, route, 19);
  }

  private drawGangway(x: number, y: number, secured: boolean, hint: boolean): void {
    const g = this.props;
    const length = this.frame.fleetY - y - 32;
    g.fillStyle(INK, 0.24);
    g.fillRoundedRect(x - 26, y - 8, 60, length + 25, 12);
    g.fillStyle(INK);
    g.fillRoundedRect(x - 27, y - 14, 54, length + 25, 12);
    g.fillStyle(secured ? GOLD : 0xffdf91);
    g.fillRoundedRect(x - 22, y - 10, 44, length + 15, 9);
    g.lineStyle(2, 0xb78236);
    for (let yy = y + 18; yy < y + length + 1; yy += 12) g.lineBetween(x - 18, yy, x + 18, yy);
    g.fillStyle(INK);
    g.fillRoundedRect(x - 32, y - 19, 64, 36, 12);
    g.fillStyle(GOLD);
    g.fillRoundedRect(x - 28, y - 15, 56, 28, 9);
    if (hint) {
      g.lineStyle(3, 0xfff1bf);
      g.strokeRoundedRect(x - 33, y - 20, 66, 39, 13);
    }
    g.fillStyle(INK);
    g.fillTriangle(x - 19, y, x - 11, y - 6, x - 11, y + 6);
    g.fillTriangle(x + 19, y, x + 11, y - 6, x + 11, y + 6);
    g.lineStyle(3, INK);
    g.lineBetween(x, y - 7, x, y + 6);
  }
}
