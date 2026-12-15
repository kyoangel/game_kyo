import Phaser from 'phaser';
import { getKit, type Kit } from '@gf/game-kit';
import { HarborView, harborSize } from './harborView.ts';
import { HarborPanels } from './panels.ts';
import { awardShift, buyUpgrade, buyWharf, readProgress, type Progress } from './progress.ts';
import { Shift, WHARVES, type Wharf } from './shift.ts';

const PROGRESS_KEY = 'harbor-progress';

export class PlayScene extends Phaser.Scene {
  private kit!: Kit;
  private view!: HarborView;
  private panels!: HarborPanels;
  private shift!: Shift;
  private progress = readProgress(null);
  private wharf: Wharf = 'market';
  private selectedWharf: Wharf = 'market';
  private mode: 'loading' | 'play' | 'pause' | 'results' = 'loading';
  private saveQueue = Promise.resolve();
  private pointer?: { id: number; offset: number; target: number };
  private stamp?: { dock: number; at: number; first: boolean };

  constructor() { super('Play'); }

  create(): void {
    this.mode = 'loading';
    this.kit = getKit(this);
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
  }

  private startShift(wharf: Wharf): void {
    this.cancelPointer();
    this.wharf = wharf;
    const config = WHARVES[wharf];
    this.shift = new Shift(config.sailings, this.progress.fastSlide, config.sharedPools);
    this.stamp = undefined;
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
    if (this.shift.finished) {
      this.cancelPointer();
      this.mode = 'results';
      this.store(awardShift(this.progress, this.shift.delivered));
      void this.kit.session.gameOver(this.shift.delivered);
      this.results();
    }
    this.draw();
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
    this.panels.showResults(this.shift.delivered, this.progress, this.nextWharf());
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
    this.view.render(this.shift, this.wharf, this.progress.stamps, !this.progress.introSeen, this.stamp);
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

  private onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || this.mode !== 'play' || this.pointer) return;
    const { x, y } = this.canvasPoint(event);
    const handle = this.view.railX(this.shift.position);
    if (Math.abs(x - handle) > 38 || Math.abs(y - this.view.rail) > 36) return;
    this.kit.audio.unlock();
    this.shift.lift();
    this.pointer = { id: event.pointerId, offset: x - handle, target: this.shift.position };
    this.game.canvas.setPointerCapture(event.pointerId);
  };

  private onMove = (event: PointerEvent): void => {
    if (!this.pointer || event.pointerId !== this.pointer.id) return;
    const { x } = this.canvasPoint(event);
    this.pointer.target = Math.max(0, Math.min(2, this.view.dockAt(x - this.pointer.offset)));
    this.shift.dragTo(this.pointer.target);
  };

  private onUp = (event: PointerEvent): void => {
    this.onMove(event);
    if (event.pointerId === this.pointer?.id) this.release();
  };

  private onCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.pointer?.id) this.cancelPointer();
  };

  private release(target = this.pointer?.target): void {
    if (!this.pointer || target === undefined) return;
    const { id } = this.pointer;
    this.pointer = undefined;
    this.shift.moveTo(Math.round(target));
    if (this.game.canvas.hasPointerCapture(id)) this.game.canvas.releasePointerCapture(id);
  }

  private cancelPointer(): void {
    if (!this.pointer) return;
    const { id } = this.pointer;
    this.pointer = undefined;
    this.shift.cancelDrag();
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
    if (this.pointer) return;
    // The pointer handle stays the primary control, with 1–3 as a keyboard alternative.
    if (['1', '2', '3'].includes(event.key)) this.shift.moveTo(Number(event.key) - 1);
  };

  private installHooks(): void {
    const scene = this;
    (window as unknown as { __harbor: unknown }).__harbor = {
      get state() {
        return {
          wharf: scene.wharf,
          elapsed: scene.shift.elapsed,
          connected: scene.shift.connectedDock,
          parked: scene.shift.parked,
          hint: !scene.progress.introSeen,
          delivered: scene.shift.delivered,
          boarded: scene.shift.docks.map((dock) => dock.ferry?.boarded ?? 0),
          fastSlide: scene.progress.fastSlide,
          stamps: scene.progress.stamps,
          rail: scene.view.rail,
          x: scene.view.railX(scene.shift.position),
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
