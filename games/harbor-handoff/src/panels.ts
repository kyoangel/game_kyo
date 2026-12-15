import { EXPRESS_COST, UPGRADES, type Progress, type UpgradeId } from './progress.ts';
import { WHARF_NAMES, WHARF_PREVIEWS, type Wharf } from './shift.ts';

interface Actions {
  pause(): void;
  resume(): void;
  restart(): void;
  lobby(): void;
  toggleSound(): Promise<boolean>;
  next(): void;
  selectWharf(wharf: Wharf): void;
  buyUpgrade(id: UpgradeId): void;
  buyWharf(): void;
}

function text(tag: string, value: string, className?: string): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function button(label: string, action: () => void, className = ''): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = label;
  node.addEventListener('click', action);
  return node;
}

export class HarborPanels {
  private readonly tools = document.createElement('div');
  private readonly sound: HTMLButtonElement;
  private readonly pause: HTMLButtonElement;
  private readonly dialog = document.createElement('dialog');
  private mode: 'pause' | 'results' | null = null;

  private readonly actions: Actions;
  private readonly hasLobby: boolean;

  constructor(actions: Actions, hasLobby: boolean, muted: boolean) {
    this.actions = actions;
    this.hasLobby = hasLobby;
    this.tools.className = 'harbor-tools';
    this.sound = button('', () => {
      this.sound.disabled = true;
      void this.actions.toggleSound().then((isMuted) => this.setSound(isMuted)).finally(() => { this.sound.disabled = false; });
    });
    this.setSound(muted);
    this.pause = button('Ⅱ', () => this.actions.pause());
    this.pause.title = 'Pause';
    this.pause.setAttribute('aria-label', 'Pause');
    this.tools.append(this.sound, this.pause);
    this.dialog.className = 'harbor-dialog';
    this.dialog.setAttribute('aria-labelledby', 'harbor-panel-title');
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (this.mode === 'pause') this.actions.resume();
    });
    document.body.append(this.tools, this.dialog);
  }

  position(canvas: HTMLCanvasElement): void {
    const rect = canvas.getBoundingClientRect();
    this.tools.style.top = `${rect.top + 10}px`;
    this.tools.style.right = `${window.innerWidth - rect.right + 10}px`;
  }

  showPause(): void {
    this.mode = 'pause';
    this.dialog.classList.remove('harbor-results');
    const actions = document.createElement('div');
    actions.className = 'panel-actions';
    const resume = button('Resume', () => this.actions.resume(), 'main-button');
    actions.append(resume, button('Restart shift', () => this.actions.restart()));
    if (this.hasLobby) actions.append(button('Back to lobby', () => this.actions.lobby()));
    this.dialog.replaceChildren(this.heading('Shift paused'), actions);
    this.show(resume);
  }

  showResults(delivered: number, progress: Progress, nextWharf: Wharf): void {
    this.mode = 'results';
    this.dialog.classList.add('harbor-results');
    const summary = document.createElement('div');
    summary.className = 'shift-summary';
    summary.append(
      text('strong', `${delivered} delivered`),
      text('p', `+${delivered} stamps earned · ${progress.stamps} to spend`),
    );

    const grid = document.createElement('div');
    grid.className = 'result-grid';
    const next = document.createElement('section');
    const nextButton = button('Next shift', () => this.actions.next(), 'main-button');
    next.append(text('h3', `Next: ${WHARF_NAMES[nextWharf]}`), text('p', WHARF_PREVIEWS[nextWharf]));
    if (progress.expressWharf) {
      const switcher = document.createElement('div');
      switcher.className = 'wharf-selector';
      switcher.setAttribute('role', 'group');
      switcher.setAttribute('aria-label', 'Choose wharf');
      for (const wharf of ['market', 'express'] as const) {
        const active = wharf === nextWharf;
        const choice = button(
          WHARF_NAMES[wharf],
          () => this.actions.selectWharf(wharf),
          active ? 'wharf-option is-active' : 'wharf-option',
        );
        choice.setAttribute('aria-pressed', String(active));
        switcher.append(choice);
      }
      next.append(switcher);
    }
    next.append(nextButton);
    if (this.hasLobby) next.append(button('Back to lobby', () => this.actions.lobby(), 'lobby-button'));

    const shop = document.createElement('section');
    shop.append(text('h3', 'Harbor upgrades'));
    for (const upgrade of UPGRADES) {
      if (!upgrade.available) {
        shop.append(text('p', `${upgrade.title} · Coming soon`, 'coming-soon'));
        continue;
      }
      const label = progress.fastSlide ? 'Faster gangway · Installed' : `Faster gangway · ${upgrade.cost} stamps`;
      const buy = button(label, () => this.actions.buyUpgrade(upgrade.id));
      buy.title = upgrade.description;
      buy.disabled = progress.fastSlide || progress.stamps < upgrade.cost;
      shop.append(buy);
    }
    const unlock = button(progress.expressWharf ? 'Express Wharf · Unlocked' : `Express Wharf · ${EXPRESS_COST} stamps`,
      () => this.actions.buyWharf());
    unlock.disabled = progress.expressWharf || progress.stamps < EXPRESS_COST;
    shop.append(unlock);
    grid.append(next, shop);
    this.dialog.replaceChildren(this.heading('Shift complete'), summary, grid);
    this.show(nextButton);
  }

  close(): void {
    this.mode = null;
    this.dialog.close();
  }

  destroy(): void {
    this.dialog.remove();
    this.tools.remove();
  }

  private show(focus: HTMLButtonElement): void {
    if (!this.dialog.open) this.dialog.showModal();
    focus.focus({ preventScroll: true });
  }

  private heading(value: string): HTMLElement {
    const heading = text('h2', value);
    heading.id = 'harbor-panel-title';
    return heading;
  }

  private setSound(muted: boolean): void {
    this.sound.textContent = muted ? '♪×' : '♪';
    this.sound.title = muted ? 'Unmute sound' : 'Mute sound';
    this.sound.setAttribute('aria-label', this.sound.title);
  }
}
