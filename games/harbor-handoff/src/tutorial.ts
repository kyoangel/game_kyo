import type { Say } from './strings.ts';

export type TutorialStep = 'dock' | 'ferry' | 'next' | 'stamps';
export interface TutorialBounds { x: number; y: number; width: number; height: number }

const STEP_NUMBER = { dock: 1, ferry: 2, next: 3, stamps: 4 };

export function shouldStartTutorial(state: unknown, data: unknown, shifts: number, best: number): boolean {
  return state === 'started' ? shifts === 0 : state === null && data === null && best === 0;
}

export class HarborTutorial {
  private readonly frame = document.createElement('div');
  private readonly bubble = document.createElement('div');
  private readonly message = document.createElement('p');
  private readonly count = document.createElement('span');
  private readonly skip = document.createElement('button');
  private readonly next = document.createElement('button');
  private readonly say: Say;

  constructor(say: Say, onSkip: () => void, onNext: () => void) {
    this.say = say;
    this.frame.className = 'tutorial-frame';
    this.frame.setAttribute('aria-hidden', 'true');
    this.bubble.className = 'tutorial-bubble';
    this.bubble.setAttribute('role', 'dialog');
    this.bubble.setAttribute('aria-labelledby', 'harbor-tutorial-message');
    this.message.id = 'harbor-tutorial-message';
    this.message.setAttribute('aria-live', 'polite');
    const actions = document.createElement('div');
    actions.className = 'tutorial-actions';
    this.skip.type = this.next.type = 'button';
    this.skip.textContent = say('tutorial.skip');
    this.skip.onclick = onSkip;
    this.next.className = 'main-button';
    this.next.onclick = onNext;
    actions.append(this.count, this.skip, this.next);
    this.bubble.append(this.message, actions);
    this.hide();
    document.body.append(this.frame, this.bubble);
  }

  show(step: TutorialStep, values?: Parameters<Say>[1]): void {
    this.frame.hidden = this.bubble.hidden = false;
    this.message.textContent = this.say(`tutorial.${step}`, values);
    this.count.textContent = this.say('tutorial.count', { step: STEP_NUMBER[step] });
    this.next.hidden = step === 'dock';
    this.next.textContent = step === 'stamps' ? this.say('tutorial.start') : this.say('tutorial.gotIt');
  }

  focusMain(): void {
    if (!this.next.hidden) this.next.focus({ preventScroll: true });
  }

  position({ x, y, width, height }: TutorialBounds, canvas: DOMRect, gameWidth: number, gameHeight: number): void {
    const sx = canvas.width / gameWidth;
    const sy = canvas.height / gameHeight;
    const left = canvas.left + x * sx;
    const top = canvas.top + y * sy;
    const right = left + width * sx;
    const bottom = top + height * sy;
    Object.assign(this.frame.style, {
      left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px`,
    });

    const margin = 8;
    const gap = 10;
    const maxWidth = Math.min(320, window.innerWidth - 2 * margin);
    const maxHeight = window.innerHeight - 2 * margin;
    const above = top - gap - margin;
    const below = window.innerHeight - bottom - gap - margin;
    const onLeft = left - gap - margin;
    const onRight = window.innerWidth - right - gap - margin;
    const { style } = this.bubble;
    style.width = `${maxWidth}px`;
    style.maxHeight = '';
    const clamp = (centered: number, size: number, viewport: number) =>
      Math.max(margin, Math.min(centered, viewport - margin - size));

    if (this.bubble.offsetHeight <= Math.max(above, below) || Math.max(onLeft, onRight) < 160) {
      const under = below >= this.bubble.offsetHeight || below >= above;
      style.maxHeight = `${Math.max(0, under ? below : above)}px`;
      style.left = `${clamp((left + right - maxWidth) / 2, maxWidth, window.innerWidth)}px`;
      style.top = `${under ? bottom + gap : top - gap - this.bubble.offsetHeight}px`;
    } else {
      const after = onRight >= onLeft;
      const sideWidth = Math.min(maxWidth, after ? onRight : onLeft);
      style.width = `${sideWidth}px`;
      style.maxHeight = `${maxHeight}px`;
      const bubbleHeight = this.bubble.offsetHeight;
      style.left = `${after ? right + gap : left - gap - sideWidth}px`;
      style.top = `${clamp((top + bottom - bubbleHeight) / 2, bubbleHeight, window.innerHeight)}px`;
    }
  }

  hide(): void {
    this.frame.hidden = this.bubble.hidden = true;
  }

  destroy(): void {
    this.skip.onclick = this.next.onclick = null;
    this.bubble.remove();
    this.frame.remove();
  }
}
