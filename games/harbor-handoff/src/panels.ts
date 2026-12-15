import { dailyWharf, EMPTY_MISSIONS, missionsFor, recentDates, shortDate } from './daily.ts';
import { describeUpgradeCards, isExpired, type finishShift, type Progress, type UpgradeCard, type UpgradeId } from './progress.ts';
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
  daily(): void;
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
  today: string;
  settlement: ReturnType<typeof finishShift>;
}

const MEDAL_LABELS: Record<Medal, string> = {
  none: 'No medal',
  bronze: 'Bronze medal',
  silver: 'Silver medal',
  gold: 'Gold medal',
  platinum: '◆ Platinum medal',
};

function isPaid(progress: Progress, date: string): boolean {
  return Boolean(progress.history[date]?.daily) || isExpired(progress.history, date);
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
  private mode: 'pause' | 'board' | 'results' | null = null;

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
    this.dialog.classList.remove('harbor-results', 'harbor-board');
    const actions = document.createElement('div');
    actions.className = 'panel-actions';
    const resume = button('Resume', () => this.actions.resume(), 'main-button');
    actions.append(resume, button('Restart shift', () => this.actions.restart()));
    if (this.hasLobby) actions.append(button('Back to lobby', () => this.actions.lobby()));
    this.dialog.replaceChildren(this.heading('Shift paused'), actions);
    this.show(resume);
  }

  showBoard(date: string, progress: Progress): void {
    this.mode = 'board';
    this.dialog.classList.add('harbor-board');
    const record = progress.history[date]?.daily;
    const paid = isPaid(progress, date);
    const card = text('section', '', 'daily-card');
    card.append(
      text('h3', 'Daily Shift'),
      text('p', `${date} · ${WHARF_NAMES[dailyWharf(date)]}`),
      text('p', 'Standard crew: all upgrades at level 1'),
      text('strong', paid ? 'Practice' : 'First run pays stamps'),
    );
    if (record) card.append(text('p', `Best ${record.score} · ${MEDAL_LABELS[record.medal]}`));

    const history = text('ul', '', 'daily-history');
    history.setAttribute('aria-label', 'Last seven days');
    for (const day of recentDates(date)) {
      const best = progress.history[day]?.daily;
      const item = text('li', '');
      item.append(text('span', shortDate(day)));
      if (best) {
        const medals: Record<Medal, string> = { none: '–', bronze: 'B', silver: 'S', gold: 'G', platinum: '◆' };
        const result = text('span', `${medals[best.medal]} ${best.score}`, `history-score medal-${best.medal}`);
        result.title = `${MEDAL_LABELS[best.medal]} · ${best.score} points`;
        result.setAttribute('aria-label', result.title);
        item.append(result);
      } else item.append(text('span', '–'));
      history.append(item);
    }

    const regular = button('Regular shift', () => this.actions.next(), paid ? 'main-button' : '');
    const daily = this.dailyButton(paid);
    const actions = text('div', '', 'result-actions');
    actions.append(daily, regular);
    if (this.hasLobby) actions.append(button('Back to lobby', () => this.actions.lobby(), 'lobby-button'));
    this.dialog.replaceChildren(this.heading('Today at the harbor'), card, history, text('h3', 'Daily missions · pay stamps once'), this.missionList(date, progress), actions);
    this.show(paid ? regular : daily);
  }

  private dailyButton(paid: boolean): HTMLButtonElement {
    return button(paid ? 'Daily practice' : 'Daily Shift', () => this.actions.daily(), paid ? 'lobby-button' : 'main-button daily-button');
  }

  private missionList(date: string, progress: Progress, completed: readonly string[] = []): HTMLElement {
    const list = text('ul', '', 'mission-list');
    list.setAttribute('aria-label', `Daily missions · ${shortDate(date)}`);
    const values = progress.history[date]?.missions ?? EMPTY_MISSIONS;
    for (const { id, kind, target, label, reward } of missionsFor(date)) {
      const value = Math.min(values[kind], target);
      const justDone = completed.includes(id);
      const item = text('li', '', justDone ? 'mission-new' : '');
      item.append(
        text('strong', label),
        text('span', justDone ? `✓ Done · +${reward}` : `${value === target ? '✓ ' : ''}${value}/${target} · +${reward}`),
      );
      list.append(item);
    }
    return list;
  }

  showResults(payload: ResultsPayload): void {
    const { wharf, delivered, fullFerries, score, progress, nextWharf, timetable, today, settlement } = payload;
    this.mode = 'results';
    this.dialog.classList.remove('harbor-board');
    this.dialog.classList.add('harbor-results');
    const { date, dailyDate, practice, shiftStamps, missionStamps, completed } = settlement;

    const targets = TUNING.targets[wharf];
    const medal = medalFor(score, targets);
    const header = document.createElement('header');
    header.className = 'results-header';

    const titleRow = document.createElement('div');
    titleRow.className = 'results-title-row';
    titleRow.append(
      this.heading(dailyDate ? `Daily ${practice ? 'practice' : 'complete'} · ${shortDate(dailyDate)}` : 'Shift complete'),
      text('span', MEDAL_LABELS[medal], `medal-pill medal-${medal}`),
    );

    const summary = document.createElement('div');
    summary.className = 'shift-summary';
    const summaryMain = document.createElement('div');
    summaryMain.className = 'summary-main';
    summaryMain.append(
      text('strong', `${score} points`),
      text('span', `+${shiftStamps} stamps · +${missionStamps} mission · ${progress.stamps} to spend`, 'summary-meta'),
    );
    const ferryWord = fullFerries === 1 ? 'ferry' : 'ferries';
    const summaryBreakdown = text(
      'div',
      `${delivered} passengers + ${fullFerries} full ${ferryWord} × ${TUNING.fullBonus} = ${score} points`,
      'summary-breakdown',
    );
    summary.append(summaryMain, summaryBreakdown);
    // Once a wharf record matches it, the line would only repeat that record.
    if (progress.allTimeBest > Math.max(progress.records.market.score, progress.records.express.score)) summary.append(text('span', `All-time best ${progress.allTimeBest}`, 'summary-meta'));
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
      const best = text('span', `${medal === 'none' ? MEDAL_LABELS.none : MEDAL_LABELS[medal].replace(' medal', '')} · Best ${score}`, 'wharf-best');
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
      text('span', `Bronze ${challenge.targets.bronze} · Silver ${challenge.targets.silver} · Gold ${challenge.targets.gold} · Platinum ${challenge.targets.platinum}`, 'stat-chip'),
      text('span', `${challenge.ferryCount} ferries`, 'stat-chip'),
      text('span', `${challenge.totalSeats} seats`, 'stat-chip'),
      text('span', `Rush: last ${challenge.rushLastSeconds} s · ${challenge.rushFerryCount} ferries`, 'stat-chip'),
    );
    challengeCard.append(stats);
    next.append(challengeCard);

    const actionRow = document.createElement('div');
    actionRow.className = 'result-actions';
    const nextButton = button('Next shift', () => this.actions.next(), 'main-button');
    actionRow.append(nextButton, this.dailyButton(isPaid(progress, today)));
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
    this.dialog.replaceChildren(header, this.missionList(date, progress, completed), grid);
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
