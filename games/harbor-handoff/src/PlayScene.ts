import Phaser from 'phaser';
import { getKit, type Kit } from '@gf/game-kit';
import { createHarborAudio } from './audio/harborAudio.ts';
import { dailyShift, shortDate, STANDARD_CREW, utcDate } from './daily.ts';
import { ferryDetails, forecastDetails, HarborView, harborSize } from './harborView.ts';
import { GangwayInput, type InputContext } from './input.ts';
import { HarborPanels } from './panels.ts';
import { buyUpgrade, buyWharf, finishShift, readProgress, type Progress } from './progress.ts';
import { MEDALS, medalFor, Shift, WHARVES, type Ferry, type Wharf } from './shift.ts';
import { createSay, type Say } from './strings.ts';
import { TUNING } from './tuning.ts';
import { firstTimetable, generateTimetable, type Timetable } from './timetable.ts';
import { HarborTutorial, shouldStartTutorial, type TutorialStep } from './tutorial.ts';

const PROGRESS_KEY = 'harbor-progress';
const TUTORIAL_KEY = 'harbor-tutorial';

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private say!: Say;
  private audio!: ReturnType<typeof createHarborAudio>;
  private view!: HarborView;
  private panels!: HarborPanels;
  private tutorial!: HarborTutorial;
  private tutorialEligible = false;
  private tutorialStep: TutorialStep | null = null;
  private tutorialDock = 0;
  private tutorialFerry?: Ferry;
  private tutorialPointer: number | null = null;
  private awaitingTutorialBoarding = false;
  private shift!: Shift;
  private readonly gangwayInput = new GangwayInput();
  private progress = readProgress(null);
  private wharf: Wharf = 'market';
  private selectedWharf: Wharf = 'market';
  private timetable!: Timetable;
  private preview?: Timetable;
  private mode: 'loading' | 'board' | 'play' | 'pause' | 'tutorial' | 'finishing' | 'results' = 'loading';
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
    this.tutorialStep = null;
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
    this.tutorial = new HarborTutorial(this.say, () => this.finishTutorial(), () => {
      if (this.tutorialStep === 'ferry') this.showTutorialForecast();
      else if (this.tutorialStep === 'next') this.showTutorial('stamps');
      else if (this.tutorialStep === 'stamps') this.finishTutorial();
    });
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
      this.tutorial.destroy();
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
    void this.saveQueue.then(() => Promise.all([
      this.kit.save.getJSON<unknown>(PROGRESS_KEY, null),
      this.kit.save.getJSON<unknown>(TUTORIAL_KEY, null),
    ])).then(([data, tutorial]) => {
      if (!alive) return;
      const oldBest = this.kit.session.best;
      this.progress = readProgress(data, oldBest);
      this.tutorialEligible = shouldStartTutorial(tutorial, data, this.progress.shifts, oldBest);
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
    this.awaitingTutorialBoarding = false;
    this.tutorialFerry = undefined;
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
    if (this.tutorialEligible && wharf === 'market' && dailyDate === undefined && this.progress.shifts === 0) {
      this.tutorialDock = this.shift.docks.findIndex(({ ferry }) => ferry !== null);
      this.storeTutorial('started');
      this.showTutorial('dock');
    } else this.draw();
  }

  private showTutorial(step: TutorialStep, values?: Parameters<Say>[1]): void {
    this.cancelPointer();
    this.mode = 'tutorial';
    this.tutorialStep = step;
    this.kit.session.pauseGameplay();
    this.panels.hidePause(true);
    this.tutorial.show(step, values);
    this.draw();
    this.tutorial.focusMain();
  }

  private showTutorialForecast(): void {
    this.tutorialFerry = undefined;
    const next = this.shift.sailings.find(({ at }) => at > this.shift.elapsed);
    if (next) {
      this.tutorialDock = next.dock;
      this.showTutorial('next', forecastDetails(next, this.shift.elapsed));
    } else this.showTutorial('stamps');
  }

  private leaveTutorialStep(): void {
    this.cancelPointer();
    this.tutorialStep = null;
    this.tutorial.hide();
    this.panels.hidePause(false);
    this.mode = 'play';
    this.kit.session.resumeGameplay();
    this.draw();
  }

  private chooseTutorialDock(): void {
    this.shift.moveTo(this.tutorialDock);
    this.awaitingTutorialBoarding = true;
    this.leaveTutorialStep();
  }

  private finishTutorial(): void {
    if (this.mode !== 'tutorial') return;
    this.tutorialEligible = false;
    this.awaitingTutorialBoarding = false;
    this.tutorialFerry = undefined;
    this.storeTutorial('done');
    this.leaveTutorialStep();
  }

  private storeTutorial(status: 'started' | 'done'): void {
    this.saveQueue = this.saveQueue.then(() => this.kit.save.setJSON(TUTORIAL_KEY, status));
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
    let boarded: number[];
    if (this.awaitingTutorialBoarding) {
      // Stop on the first boarding tick, even when a frame spans several ticks.
      boarded = [];
      while (ms > 0 && boarded.length === 0 && !this.shift.finished) {
        const slice = Math.min(ms, TUNING.tickMs);
        this.shift.advance(slice, boarded);
        ms -= slice;
      }
    } else boarded = this.shift.advance(ms);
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
    else if (this.awaitingTutorialBoarding && boarded.length > 0) {
      this.awaitingTutorialBoarding = false;
      this.tutorialDock = boarded[0]!;
      const { ferry, departing } = this.shift.docks[this.tutorialDock]!;
      const first = departing?.at === this.shift.elapsed ? departing : ferry;
      if (first) {
        this.tutorialFerry = first;
        this.showTutorial('ferry', { ...ferryDetails(first, this.shift.elapsed), bonus: TUNING.fullBonus });
        return;
      }
    }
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
    this.view.render(this.shift, this.wharf, this.progress.stamps, this.hintVisible, {
      stamp: this.stamp,
      arrival: this.arrival,
      finishAge: this.finishAge,
      dailyLabel: this.dailyDate ? this.say('hud.daily', { date: shortDate(this.dailyDate, this.say).toUpperCase() }) : undefined,
      idle: this.mode === 'board',
      tutorialFerry: this.tutorialFerry === this.shift.docks[this.tutorialDock]?.ferry ? undefined : this.tutorialFerry,
    });
    if (this.tutorialStep) {
      this.tutorial.position(this.view.tutorialBounds(this.tutorialStep, this.tutorialDock, this.tutorialFerry?.sailing.seats ?? 0),
        this.game.canvas.getBoundingClientRect(), this.scale.width, this.scale.height);
    }
  }

  private get hintVisible(): boolean {
    return !this.progress.introSeen && this.tutorialStep === null;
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
    if (event.button !== 0) return;
    if (this.tutorialStep === 'dock' && this.tutorialPointer === null) {
      this.tutorialPointer = event.pointerId;
      this.game.canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (this.mode !== 'play') return;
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
    if (this.tutorialPointer === event.pointerId) {
      const { x, y } = this.canvasPoint(event);
      this.cancelPointer();
      if (this.view.dockColumnAt(x, y) === this.tutorialDock) this.chooseTutorialDock();
      return;
    }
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
    if (this.gangwayInput.activeId === event.pointerId || this.tutorialPointer === event.pointerId) this.cancelPointer();
  };

  private cancelPointer(): void {
    if (this.tutorialPointer !== null) {
      const id = this.tutorialPointer;
      this.tutorialPointer = null;
      if (this.game.canvas.hasPointerCapture(id)) this.game.canvas.releasePointerCapture(id);
    }
    const id = this.gangwayInput.activeId;
    if (id === null) return;
    const action = this.gangwayInput.cancel(id);
    if (action.type === 'dragCancel') this.shift.cancelDrag();
    if (this.game.canvas.hasPointerCapture(id)) this.game.canvas.releasePointerCapture(id);
  }

  private onKey = (event: KeyboardEvent): void => {
    if (this.mode === 'tutorial') {
      if (event.key === 'Escape') event.preventDefault();
      if (this.tutorialStep === 'dock' && !event.repeat && event.key === String(this.tutorialDock + 1)) this.chooseTutorialDock();
      return;
    }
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
          hint: scene.hintVisible,
          tutorial: scene.tutorialStep,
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
