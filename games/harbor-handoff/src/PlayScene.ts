import Phaser from 'phaser';
import { getKit, type Kit } from '@gf/game-kit';
import { HarborView, harborSize } from './harborView.ts';
import { GangwayInput, type InputContext } from './input.ts';
import { HarborPanels } from './panels.ts';
import { awardShift, buyUpgrade, buyWharf, readProgress, type Progress } from './progress.ts';
import { medalFor, Shift, WHARVES, type Wharf } from './shift.ts';
import { TUNING } from './tuning.ts';

const PROGRESS_KEY = 'harbor-progress';

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private view!: HarborView;
  private panels!: HarborPanels;
  private shift!: Shift;
  private readonly gangwayInput = new GangwayInput();
  private progress = readProgress(null);
  private wharf: Wharf = 'market';
  private selectedWharf: Wharf = 'market';
  private lastBest = 0;
  private mode: 'loading' | 'play' | 'pause' | 'finishing' | 'results' = 'loading';
  private finishAge = 0;
  private finishedAt = 0;
  private saveQueue = Promise.resolve();
  private stamp?: { dock: number; at: number; first: boolean };
  private arrival?: { dock: number; at: number };

  constructor() { super('Play'); }

  create(): void {
    this.mode = 'loading';
    this.kit = getKit(this);
    this.lastBest = this.kit.session.best;
    this.view = new HarborView(this);
    this.panels = new HarborPanels({
      pause: () => this.pause(),
      resume: () => this.resume(),
      restart: () => this.startShift(this.wharf),
      lobby: () => this.kit.backToLobby(),
      toggleSound: async () => {
        await this.kit.audio.toggleMute();
        return this.kit.audio.muted;
      },
      next: () => this.startShift(this.nextWharf()),
      selectWharf: (wharf) => this.selectWharf(wharf),
      buyUpgrade: (id) => this.purchase(buyUpgrade(this.progress, id)),
      buyWharf: () => {
        const next = buyWharf(this.progress);
        if (next !== this.progress) this.selectedWharf = 'express';
        this.purchase(next);
      },
    }, Boolean(this.kit.platform.lobbyUrl), this.kit.audio.muted);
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
      this.kit.audio.music.stop();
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
      this.progress = readProgress(data);
      this.lastBest = Math.max(this.lastBest, this.kit.session.best);
      this.selectedWharf = this.progress.expressWharf ? 'express' : 'market';
      this.startShift(this.selectedWharf);
      if (__GK_TEST_HOOKS__) this.installHooks();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!alive || performance.getEntriesByName('harbor-first-screen').length) return;
        performance.mark('harbor-first-screen');
      }));
    });
  }

  update(_time: number, delta: number): void {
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

  private startShift(wharf: Wharf): void {
    this.cancelPointer();
    this.wharf = wharf;
    const config = WHARVES[wharf];
    this.shift = new Shift(config.sailings, this.progress.fastSlide, config.sharedPools);
    this.finishAge = 0;
    this.stamp = undefined;
    this.arrival = undefined;
    this.panels.close();
    this.mode = 'play';
    this.kit.session.stop();
    this.kit.session.start();
    this.kit.audio.music.setMode('normal');
    this.kit.audio.music.start();
    this.draw();
  }

  private pause(): void {
    if (this.mode !== 'play') return;
    this.cancelPointer();
    this.mode = 'pause';
    this.kit.session.pauseGameplay();
    this.kit.audio.music.stop();
    this.panels.showPause();
  }

  private resume(): void {
    if (this.mode !== 'pause') return;
    this.panels.close();
    this.mode = 'play';
    this.kit.session.resumeGameplay();
    this.kit.audio.music.start();
  }

  private onBlur = (): void => {
    // A background tab never loses seats to the timer.
    this.pause();
  };

  private step(ms: number): void {
    const before = this.shift.elapsed;
    const wasRush = this.shift.rush;
    const prevConnected = this.shift.connectedDock;
    for (const dock of this.shift.advance(ms)) {
      const first = !this.progress.introSeen;
      if (first) {
        this.store({ ...this.progress, introSeen: true });
        this.kit.audio.sfx('medal');
      } else {
        this.kit.audio.sfx('nearMiss', { step: this.shift.docks[dock]!.ferry?.boarded ?? 0 });
      }
      if (!this.stamp?.first || this.shift.elapsed - this.stamp.at >= 1050 || first) {
        this.stamp = { dock, at: this.shift.elapsed, first };
      }
    }
    const nowConnected = this.shift.connectedDock;
    if (nowConnected !== null && nowConnected !== prevConnected) {
      this.arrival = { dock: nowConnected, at: this.shift.elapsed };
      this.kit.audio.sfx('click');
    }
    for (const { departing } of this.shift.docks) {
      if (departing && departing.at > before) {
        this.kit.audio.sfx(departing.fullStreak > 0 ? 'pickup' : 'shield');
      }
    }
    if (!wasRush && this.shift.rush) this.kit.audio.music.setMode('rush');
    if (this.shift.finished) this.finishShift();
    this.draw();
  }

  private finishShift(): void {
    this.cancelPointer();
    this.mode = 'finishing';
    this.finishedAt = performance.now();
    this.kit.audio.music.stop();
    const { score } = this.shift;
    this.lastBest = Math.max(this.lastBest, this.kit.session.best, score);
    this.store(awardShift(this.progress, score));
    void this.kit.session.gameOver(score);
  }

  private nextWharf(): Wharf {
    return this.progress.expressWharf ? this.selectedWharf : 'market';
  }

  private selectWharf(wharf: Wharf): void {
    if (this.mode !== 'results' || (wharf === 'express' && !this.progress.expressWharf)) return;
    if (this.selectedWharf === wharf) return;
    this.selectedWharf = wharf;
    this.kit.audio.sfx('click');
    this.results();
  }

  private results(): void {
    this.panels.showResults({
      wharf: this.wharf,
      delivered: this.shift.delivered,
      fullFerries: this.shift.fullFerries,
      score: this.shift.score,
      best: Math.max(this.lastBest, this.kit.session.best),
      progress: this.progress,
      nextWharf: this.nextWharf(),
    });
  }

  private purchase(progress: Progress): void {
    if (progress === this.progress || this.mode !== 'results') return;
    this.store(progress);
    this.kit.audio.sfx('click');
    this.results();
    this.draw();
  }

  private store(progress: Progress): void {
    this.progress = progress;
    this.saveQueue = this.saveQueue.then(() => this.kit.save.setJSON(PROGRESS_KEY, progress));
  }

  private draw(): void {
    this.view.render(this.shift, this.wharf, this.progress.stamps, !this.progress.introSeen, {
      stamp: this.stamp,
      arrival: this.arrival,
      fastSlide: this.progress.fastSlide,
      finishAge: this.finishAge,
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
      this.kit.audio.unlock();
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
          musicMode: scene.kit.audio.music.mode,
          ...scene.view.feedbackState(),
          medal: medalFor(scene.shift.score, TUNING.targets[scene.wharf]),
          best: Math.max(scene.lastBest, scene.kit.session.best),
          boarded: scene.shift.docks.map((dock) => dock.ferry?.boarded ?? 0),
          fastSlide: scene.progress.fastSlide,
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
      advance: (ms: number) => {
        if (scene.mode === 'play' && Number.isFinite(ms) && ms > 0) scene.step(ms);
      },
    };
  }
}
