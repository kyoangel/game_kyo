import { describeUpgradeCards, type Progress, type UpgradeCard, type UpgradeId } from './progress.ts';
import { describeChallenge, medalFor, WHARVES, WHARF_NAMES, type Medal, type Wharf } from './shift.ts';
import { TUNING } from './tuning.ts';
import type { Timetable } from './timetable.ts';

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

export interface ResultsPayload {
  wharf: Wharf;
  delivered: number;
  fullFerries: number;
  score: number;
  progress: Progress;
  nextWharf: Wharf;
  timetable: Timetable;
}

const MEDAL_LABELS: Record<Medal, string> = {
  none: 'No medal',
  bronze: 'Bronze medal',
  silver: 'Silver medal',
  gold: 'Gold medal',
};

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

  showResults(payload: ResultsPayload): void {
    const { wharf, delivered, fullFerries, score, progress, nextWharf, timetable } = payload;
    this.mode = 'results';
    this.dialog.classList.add('harbor-results');

    const targets = TUNING.targets[wharf];
    const medal = medalFor(score, targets);
    const header = document.createElement('header');
    header.className = 'results-header';

    const titleRow = document.createElement('div');
    titleRow.className = 'results-title-row';
    titleRow.append(
      this.heading('Shift complete'),
      text('span', MEDAL_LABELS[medal], `medal-pill medal-${medal}`),
    );

    const summary = document.createElement('div');
    summary.className = 'shift-summary';
    const summaryMain = document.createElement('div');
    summaryMain.className = 'summary-main';
    summaryMain.append(
      text('strong', `${score} points`),
      text('span', `+${score} stamps · ${progress.stamps} to spend`, 'summary-meta'),
    );
    const ferryWord = fullFerries === 1 ? 'ferry' : 'ferries';
    const summaryBreakdown = text(
      'div',
      `${delivered} passengers + ${fullFerries} full ${ferryWord} × ${TUNING.fullBonus} = ${score} points`,
      'summary-breakdown',
    );
    summary.append(summaryMain, summaryBreakdown);
    if (progress.allTimeBest > 0) summary.append(text('span', `All-time best ${progress.allTimeBest}`, 'summary-meta'));
    header.append(titleRow, summary);

    const grid = document.createElement('div');
    grid.className = 'result-grid';

    // Next-shift challenge preview + primary action
    const challenge = describeChallenge(nextWharf, { config: { ...WHARVES[nextWharf], sailings: timetable.sailings } });
    const next = document.createElement('section');
    next.className = 'next-section';
    const previewTitle = document.createElement('div');
    previewTitle.className = 'preview-title';
    previewTitle.append(
      text('h3', `Next: ${challenge.name}`),
      text('span', `Timetable #${timetable.seed.toString(16).toUpperCase().padStart(8, '0')}`, 'timetable-seed'),
    );
    next.append(previewTitle);

    const switcher = document.createElement('div');
    switcher.className = 'wharf-selector';
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', 'Choose wharf');
    const options = progress.expressWharf ? ['market', 'express'] as const : ['market'] as const;
    for (const option of options) {
      const { medal, score } = progress.records[option];
      const name = WHARF_NAMES[option];
      const active = option === nextWharf;
      const choice = progress.expressWharf
        ? button('', () => this.actions.selectWharf(option), active ? 'wharf-option is-active' : 'wharf-option')
        : text('div', '', 'wharf-option wharf-record');
      const best = text('span', `${MEDAL_LABELS[medal]} · Best ${score}`, 'wharf-best');
      best.id = `harbor-record-${option}`;
      if (choice instanceof HTMLButtonElement) {
        choice.setAttribute('aria-label', name);
        choice.setAttribute('aria-pressed', String(active));
        choice.setAttribute('aria-describedby', best.id);
      }
      choice.append(
        text('strong', name),
        best,
      );
      switcher.append(choice);
    }
    next.append(switcher);

    const challengeCard = document.createElement('div');
    challengeCard.className = 'challenge-card';
    const stats = document.createElement('div');
    stats.className = 'challenge-stats';
    stats.append(
      text('span', `Bronze ${challenge.targets.bronze} · Silver ${challenge.targets.silver} · Gold ${challenge.targets.gold} points`, 'stat-chip'),
      text('span', `${challenge.ferryCount} ferries`, 'stat-chip'),
      text('span', `${challenge.totalSeats} seats`, 'stat-chip'),
      text('span', `Rush: last ${challenge.rushLastSeconds} s · ${challenge.rushFerryCount} ferries`, 'stat-chip'),
      text('span', `+${challenge.fullBonus} points per full ferry`, 'stat-chip'),
    );
    const rulesList = document.createElement('ul');
    rulesList.className = 'challenge-rules';
    for (const rule of challenge.rules) {
      rulesList.append(text('li', rule));
    }
    challengeCard.append(stats, rulesList);
    next.append(challengeCard);

    const actionRow = document.createElement('div');
    actionRow.className = 'result-actions';
    const nextButton = button('Next shift', () => this.actions.next(), 'main-button');
    actionRow.append(nextButton);
    if (this.hasLobby) actionRow.append(button('Back to lobby', () => this.actions.lobby(), 'lobby-button'));
    next.append(actionRow);

    const shop = document.createElement('section');
    shop.className = 'shop-section';
    shop.append(text('h3', 'Upgrades'));
    const list = document.createElement('div');
    list.className = 'upgrade-list';
    list.append(...describeUpgradeCards(progress).map((card) => this.buildBuyCard(card)));
    shop.append(list);

    grid.append(next, shop);
    this.dialog.replaceChildren(header, grid);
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

  private buildBuyCard(card: UpgradeCard): HTMLButtonElement {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = `upgrade-card is-${card.state}`;
    node.disabled = !card.canBuy;
    node.addEventListener('click', () => {
      if (card.id === 'expressWharf') this.actions.buyWharf();
      else this.actions.buyUpgrade(card.id);
    });

    const top = document.createElement('span');
    top.className = 'upgrade-top';
    top.append(
      text('span', card.name, 'upgrade-name'),
      text('span', card.stateLabel, `upgrade-state state-${card.state}`),
    );

    if (card.level !== undefined) {
      const pips = text('span', '', 'level-pips');
      pips.setAttribute('role', 'img');
      pips.setAttribute('aria-label', `Level ${card.level} of 3`);
      for (let i = 0; i < 3; i++) {
        const pip = text('span', '', i < card.level ? 'level-pip is-filled' : 'level-pip');
        pips.append(pip);
      }
      top.insertBefore(pips, top.lastChild);
    }

    const bottom = document.createElement('span');
    bottom.className = 'upgrade-bottom';
    bottom.append(text('span', card.metric, 'upgrade-metric'));
    if (card.cost !== null) bottom.append(text('span', `${card.cost} stamps`, 'upgrade-cost'));

    node.append(top, bottom);
    return node;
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
