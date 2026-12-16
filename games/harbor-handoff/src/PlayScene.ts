import Phaser from 'phaser';
import { getKit, type Kit } from '@gf/game-kit';
import { createHarborAudio } from './audio/harborAudio.ts';
import { dailyShift, shortDate, STANDARD_CREW, utcDate } from './daily.ts';
import { HarborView, harborSize } from './harborView.ts';
import { GangwayInput, type InputContext } from './input.ts';
import { HarborPanels } from './panels.ts';
import { buyUpgrade, buyWharf, finishShift, readProgress, type Progress } from './progress.ts';
import { MEDALS, medalFor, Shift, WHARVES, type Wharf } from './shift.ts';
import { createSay, type Say } from './strings.ts';
import { TUNING } from './tuning.ts';
import { firstTimetable, generateTimetable, type Timetable } from './timetable.ts';

const PROGRESS_KEY = 'harbor-progress';

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private say!: Say;
  private audio!: ReturnType<typeof createHarborAudio>;
  private view!: HarborView;
  private panels!: HarborPanels;
  private shift!: Shift;
  private readonly gangwayInput = new GangwayInput();
  private progress = readProgress(null);
  private wharf: Wharf = 'market';
  private selectedWharf: Wharf = 'market';
  private timetable!: Timetable;
  private preview?: Timetable;
  private mode: 'loading' | 'board' | 'play' | 'pause' | 'finishing' | 'results' = 'loading';
  private dailyDate?: string;
  private panelDate?: string;
  private settlement?: ReturnType<typeof finishShift>;
  private finishAge = 0;
  private finishedAt = 0;
  private saveQueue = Promise.resolve();
  private stamp?: { dock: number; at: number; first: boolean };
  private arrival?: { dock: number; at: number };

  private readonly clock: () => number;

  constructor(clock: () => number = () => Date.now()) {
    super('Play');
    this.clock = clock;
  }

  create(): void {
    this.mode = 'loading';
    this.kit = getKit(this);
    this.say = createSay((key) => this.kit.t(key));
    document.documentElement.lang = this.say('lang');
    this.audio = createHarborAudio(this.kit.audio.output, () => this.kit.session.paused);
    this.view = new HarborView(this, this.say);
    this.panels = new HarborPanels({
      pause: () => this.pause(),
      resume: () => this.resume(),
      restart: () => this.startShift(this.wharf, this.timetable, this.dailyDate),
      lobby: () => this.kit.backToLobby(),
      toggleSound: async () => {
        await this.kit.audio.toggleMute();
        return this.kit.audio.muted;
      },
      next: () => this.startShift(this.nextWharf(), this.preview),
      daily: () => this.startDaily(),
      selectWharf: (wharf) => this.selectWharf(wharf),
      buyUpgrade: (id) => this.purchase(buyUpgrade(this.progress, id)),
      buyWharf: () => {
        const next = buyWharf(this.progress);
        if (next !== this.progress) this.selectedWharf = 'express';
        this.purchase(next);
      },
    }, Boolean(this.kit.platform.lobbyUrl), this.kit.audio.muted, this.say);
    this.resize();

    const canvas = this.game.canvas;
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('lostpointercapture', this.onCancel);
    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKey);
    let alive = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      alive = false;
      this.cancelPointer();
      this.panels.destroy();
      this.audio.dispose();
      canvas.removeEventListener('pointerdown', this.onDown);
      canvas.removeEventListener('pointermove', this.onMove);
      canvas.removeEventListener('pointerup', this.onUp);
      canvas.removeEventListener('pointercancel', this.onCancel);
      canvas.removeEventListener('lostpointercapture', this.onCancel);
      this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
      window.removeEventListener('resize', this.resize);
      window.removeEventListener('keydown', this.onKey);
    });
    void this.saveQueue.then(() => this.kit.save.getJSON<unknown>(PROGRESS_KEY, null)).then((data) => {
      if (!alive) return;
      const oldBest = this.kit.session.best;
      this.progress = readProgress(data, oldBest);
      if (data !== null || oldBest > 0) this.store(this.progress);
      this.selectedWharf = this.progress.expressWharf ? 'express' : 'market';
      this.publishBestMedal(oldBest);
      if (this.progress.shifts >= 1) {
        this.wharf = this.selectedWharf;
        this.timetable = { ...firstTimetable(), sailings: [] };
        this.shift = new Shift(this.timetable.sailings, this.progress.levels, WHARVES[this.wharf].sharedPools);
        this.mode = 'board';
        this.board(utcDate(this.clock));
        this.draw();
      } else {
        this.startShift('market', firstTimetable());
      }
      if (__GK_TEST_HOOKS__) this.installHooks();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!alive || performance.getEntriesByName('harbor-first-screen').length) return;
        performance.mark('harbor-first-screen');
      }));
    });
  }

  update(_time: number, delta: number): void {
    if (this.mode === 'board' || this.mode === 'results') {
      const date = utcDate(this.clock);
      if (date !== this.panelDate) {
        if (this.mode === 'board') this.board(date);
        else this.results();
      }
    }
    if (this.mode === 'play') this.step(Math.min(delta, 100));
    else if (this.mode === 'finishing') {
      // Wall clock: Phaser shrinks delta on slow devices, which would stretch this one-second beat.
      this.finishAge = performance.now() - this.finishedAt;
      this.draw();
      if (this.finishAge >= TUNING.departureFeedbackMs) {
        this.mode = 'results';
        this.results();
      }
    }
  }

  private newTimetable(wharf: Wharf): Timetable {
    const tutorial = wharf === 'market' && !this.progress.introSeen;
    return tutorial ? firstTimetable() : generateTimetable(wharf, this.newSeed(), this.progress.levels);
  }

  private newSeed(): number {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    return seed === this.timetable?.seed ? (seed + 1) >>> 0 : seed;
  }

  private board(date: string): void {
    this.panelDate = date;
    this.panels.showBoard(date, this.progress);
  }

  private startDaily(): void {
    const { date, wharf, timetable } = dailyShift(utcDate(this.clock));
    this.startShift(wharf, timetable, date);
  }

  private startShift(wharf: Wharf, timetable = this.newTimetable(wharf), dailyDate?: string): void {
    this.cancelPointer();
    this.wharf = wharf;
    this.dailyDate = dailyDate;
    const config = WHARVES[wharf];
    this.timetable = timetable;
    this.preview = undefined;
    this.shift = new Shift(timetable.sailings, dailyDate ? STANDARD_CREW : this.progress.levels, config.sharedPools);
    this.finishAge = 0;
    this.stamp = undefined;
    this.arrival = undefined;
    this.panels.close();
    this.mode = 'play';
    this.kit.session.stop();
    this.kit.session.start();
    this.draw();
  }

  private pause(): void {
    if (this.mode !== 'play') return;
    this.cancelPointer();
    this.mode = 'pause';
    this.kit.session.pauseGameplay();
    this.panels.showPause();
  }

  private resume(): void {
    if (this.mode !== 'pause') return;
    this.panels.close();
    this.mode = 'play';
    this.kit.session.resumeGameplay();
  }

  private onBlur = (): void => {
    // A background tab never loses seats to the timer.
    this.pause();
  };

  private step(ms: number): void {
    const before = this.shift.elapsed;
    const prevConnected = this.shift.connectedDock;
    const boarded = this.shift.advance(ms);
    const counts = new Map<number, number>();
    for (const dock of boarded) counts.set(dock, (counts.get(dock) ?? 0) + 1);
    for (const dock of boarded) {
      const berth = this.shift.docks[dock]!;
      const ferry = berth.departing && berth.departing.at > before ? berth.departing : berth.ferry;
      const remaining = counts.get(dock)! - 1;
      counts.set(dock, remaining);
      const first = !this.progress.introSeen;
      if (first) this.store({ ...this.progress, introSeen: true });
      this.audio.event(first ? 'first' : 'board', (ferry?.boarded ?? 1) - remaining);
      if (ferry && remaining === 0 && ferry.boarded === ferry.sailing.seats) this.audio.event('full');
      if (!this.stamp?.first || this.shift.elapsed - this.stamp.at >= 1050 || first) {
        this.stamp = { dock, at: this.shift.elapsed, first };
      }
    }
    const nowConnected = this.shift.connectedDock;
    if (nowConnected !== null && nowConnected !== prevConnected) {
      this.arrival = { dock: nowConnected, at: this.shift.elapsed };
      this.audio.event('latch');
    }
    for (const { departing } of this.shift.docks) {
      if (departing && departing.at > before) {
        this.audio.event(departing.boarded === departing.sailing.seats ? 'departFull' : 'depart');
      }
    }
    if (this.shift.finished) this.finishShift();
    this.draw();
  }

  private finishShift(): void {
    this.cancelPointer();
    this.mode = 'finishing';
    this.finishedAt = performance.now();
    const settlement = finishShift(this.progress, this.wharf, this.shift, utcDate(this.clock), this.dailyDate);
    this.settlement = settlement;
    this.store(settlement.progress);
    if (this.dailyDate) this.kit.session.stop();
    else void this.kit.session.gameOver(this.shift.score).then(() => this.publishBestMedal(this.kit.session.best));
  }

  private nextWharf(): Wharf {
    return this.progress.expressWharf ? this.selectedWharf : 'market';
  }

  private selectWharf(wharf: Wharf): void {
    if (this.mode !== 'results' || (wharf === 'express' && !this.progress.expressWharf)) return;
    if (this.selectedWharf === wharf) return;
    this.selectedWharf = wharf;
    this.audio.event('click');
    this.results();
  }

  private results(seed = this.preview?.seed ?? this.newSeed()): void {
    const nextWharf = this.nextWharf();
    this.preview = generateTimetable(nextWharf, seed, this.progress.levels);
    this.panelDate = utcDate(this.clock);
    this.panels.showResults({
      wharf: this.wharf,
      delivered: this.shift.delivered,
      fullFerries: this.shift.fullFerries,
      score: this.shift.score,
      progress: this.progress,
      nextWharf,
      timetable: this.preview,
      today: this.panelDate,
      settlement: this.settlement!,
    });
  }

  private purchase(progress: Progress): void {
    if (progress === this.progress || this.mode !== 'results') return;
    this.store(progress);
    this.audio.event('click');
    this.results();
    this.draw();
  }

  private store(progress: Progress): void {
    this.progress = progress;
    this.saveQueue = this.saveQueue.then(() => this.kit.save.setJSON(PROGRESS_KEY, progress));
  }

  private publishBestMedal(score: number): void {
    const rank = Math.max(0, ...Object.values(this.progress.records)
      .filter((record) => record.score === score)
      .map((record) => MEDALS.indexOf(record.medal)));
    if (score <= 0) return;
    const medal = MEDALS[rank]!;
    // Stored in English; the lobby translates it, so it follows a later language switch.
    const label = rank > 0 ? medal[0]!.toUpperCase() + medal.slice(1) : '';
    this.saveQueue = this.saveQueue.then(() => this.kit.save.setJSON('best-medal', { score, label }));
  }

  private draw(): void {
    this.view.render(this.shift, this.wharf, this.progress.stamps, !this.progress.introSeen, {
      stamp: this.stamp,
      arrival: this.arrival,
      finishAge: this.finishAge,
      dailyLabel: this.dailyDate ? this.say('hud.daily', { date: shortDate(this.dailyDate, this.say).toUpperCase() }) : undefined,
      idle: this.mode === 'board',
    });
  }

  private resize = (): void => {
    this.cancelPointer();
    const { width, height } = harborSize(window.innerWidth, window.innerHeight);
    if (this.scale.width !== width || this.scale.height !== height) this.scale.setGameSize(width, height);
    this.scale.refresh();
    this.view.resize(width, height);
    this.panels.position(this.game.canvas);
    if (this.mode !== 'loading') this.draw();
  };

  private canvasPoint(event: PointerEvent): { x: number; y: number } {
    const box = this.game.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * this.scale.width / box.width,
      y: (event.clientY - box.top) * this.scale.height / box.height,
    };
  }

  private inputContext(): InputContext {
    return {
      handleX: this.view.railX(this.shift.visualPosition),
      railY: this.view.rail,
      position: this.shift.visualPosition,
      dockAt: (x) => this.view.dockAt(x),
      dockColumnAt: (x, y) => this.view.dockColumnAt(x, y),
    };
  }

  private onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || this.mode !== 'play') return;
    const { x, y } = this.canvasPoint(event);
    const action = this.gangwayInput.down(event.pointerId, x, y, this.inputContext());
    if (this.gangwayInput.activeId === event.pointerId) {
      this.game.canvas.setPointerCapture(event.pointerId);
    }
    if (action.type === 'dragStart') {
      this.shift.lift();
      this.draw();
    }
  };

  private onMove = (event: PointerEvent): void => {
    if (this.gangwayInput.activeId !== event.pointerId) return;
    const { x, y } = this.canvasPoint(event);
    const action = this.gangwayInput.move(event.pointerId, x, y, this.inputContext());
    if (action.type === 'dragMove') {
      this.shift.dragTo(action.target);
    }
  };

  private onUp = (event: PointerEvent): void => {
    if (this.gangwayInput.activeId !== event.pointerId) return;
    const { x, y } = this.canvasPoint(event);
    const action = this.gangwayInput.up(event.pointerId, x, y, this.inputContext());
    if (this.game.canvas.hasPointerCapture(event.pointerId)) {
      this.game.canvas.releasePointerCapture(event.pointerId);
    }
    if (action.type === 'dragEnd' || action.type === 'tap') {
      this.shift.moveTo(action.dock);
      this.draw();
    }
  };

  private onCancel = (event: PointerEvent): void => {
    if (this.gangwayInput.activeId === event.pointerId) this.cancelPointer();
  };

  private cancelPointer(): void {
    const id = this.gangwayInput.activeId;
    if (id === null) return;
    const action = this.gangwayInput.cancel(id);
    if (action.type === 'dragCancel') this.shift.cancelDrag();
    if (this.game.canvas.hasPointerCapture(id)) this.game.canvas.releasePointerCapture(id);
  }

  private onKey = (event: KeyboardEvent): void => {
    if (this.mode !== 'play' || this.kit.session.state !== 'playing' || event.repeat) return;
    if (event.key === 'Escape') {
      // Prevent Chromium's native <dialog> close-watcher from cancelling the modal on the same Escape press.
      event.preventDefault();
      this.pause();
      return;
    }
    if (this.gangwayInput.dragging) return;
    // Tap/drag are primary controls, with 1–3 as a keyboard alternative.
    if (['1', '2', '3'].includes(event.key)) {
      this.cancelPointer();
      this.shift.moveTo(Number(event.key) - 1);
      this.draw();
    }
  };

  private installHooks(): void {
    const scene = this;
    (window as unknown as { __harbor: unknown }).__harbor = {
      get state() {
        return {
          wharf: scene.wharf,
          elapsed: scene.shift.elapsed,
          connected: scene.shift.connectedDock,
          targetDock: scene.shift.targetDock,
          sliding: scene.shift.sliding,
          position: scene.shift.position,
          visualPosition: scene.shift.visualPosition,
          parked: scene.shift.parked,
          hint: !scene.progress.introSeen,
          delivered: scene.shift.delivered,
          score: scene.shift.score,
          fullFerries: scene.shift.fullFerries,
          shifts: scene.progress.shifts,
          music: scene.audio.state,
          ...scene.view.feedbackState(),
          medal: medalFor(scene.shift.score, TUNING.targets[scene.wharf]),
          best: scene.progress.records[scene.wharf].score,
          records: scene.progress.records,
          allTimeBest: scene.progress.allTimeBest,
          seed: scene.timetable.seed,
          attempts: scene.timetable.attempts,
          fallback: scene.timetable.fallback,
          sailings: scene.timetable.sailings,
          preview: scene.preview,
          levels: scene.dailyDate ? STANDARD_CREW : scene.progress.levels,
          ownedLevels: scene.progress.levels,
          lanes: scene.shift.lanes,
          queueRouteCounts: scene.shift.docks.map(({ queue }) => Object.values(queue).filter(Boolean).length),
          waiting: scene.shift.docks.map(({ queue }) => queue.triangle + queue.circle + queue.square),
          boarded: scene.shift.docks.map((dock) => dock.ferry?.boarded ?? 0),
          stamps: scene.progress.stamps,
          rail: scene.view.rail,
          shore: scene.view.metrics.shore,
          fleetY: scene.view.metrics.fleetY,
          tapTop: scene.view.metrics.tapTop,
          tapBottom: scene.view.metrics.tapBottom,
          x: scene.view.railX(scene.shift.visualPosition),
          docks: [0, 1, 2].map((dock) => scene.view.railX(dock)),
          width: scene.scale.width,
          height: scene.scale.height,
        };
      },
      forceSeed: (value: number) => {
        if (!Number.isSafeInteger(value)) return;
        const seed = value >>> 0;
        if (scene.mode === 'results') scene.results(seed);
        else if (scene.mode === 'play') {
          scene.startShift(scene.wharf, generateTimetable(scene.wharf, seed, scene.progress.levels));
        }
      },
      advance: (ms: number) => {
        if (scene.mode === 'play' && Number.isFinite(ms) && ms > 0) scene.step(ms);
      },
    };
  }
}
