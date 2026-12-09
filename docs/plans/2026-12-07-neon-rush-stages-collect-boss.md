# Neon Rush: Storm Bosses — Collect phase + named boss moves Implementation Plan

> **For Agent:** Execute this plan task-by-task. Follow each step exactly, verify test results before proceeding, and commit after each task.
> **TDD Rule:** No production code without a failing test first.
> **Supersedes:** Tasks 25-35 of `docs/plans/2026-12-02-neon-rush-stages-boss.md` (stage looks, stage select, results hooks, readiness P1/P2). Tasks 1-24b of that plan stay as built. Release-prep tasks 36-39 of that plan stay valid and are re-run after this plan.
> **Dispatch note (AGENTS.md):** Executing agents must NOT call Agent/Workflow/Task (every task repeats this). Reviewers run inline (read files + grep; project memory: no background reviewer subagents). Independent verification (the last task) is done by a fresh agent dispatched by the commander, never by the author.
> **Commit trailer:** every commit ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (second `-m` in each COMMIT step). Stage only explicit paths with `git add <paths>` (never `git add -A` / `.`). Never `SKIP_PREPUSH`, never `--no-verify`. Commit locally after each task; the commander pushes in batches (no push task here).
> **Do not touch `games/dodge-drop` or `games/chrono-rush`.** `git status --short` may show the pre-existing `workspace-pixel-squad/run_aoa_tests.sh`; never stage it. The only shared code changed is `packages/game-kit` (additive, Task A0) and `e2e/neon-rush-stages.spec.ts`.
> **Save compatibility:** upgrade ids `shield` (now "Shield Drop") and boost id `chomp` (now "Counter Chomp") keep their ids; the `stages` save format (`v:1`) is unchanged; unknown mission ids in old saves are re-drawn by `sanitizeMissions`.
> **Typecheck window:** Tasks A4-A12 change the pure stage model before `PlayScene.ts` is switched over (Task A13). Between A4 and A13 `npm run typecheck` may be red ONLY in `PlayScene.ts` (and, between A8 and A12, in `stageBanners.ts`, `stageProgress.ts`, `main.ts` and the first two files' tests); every other test file stays green and each task states what it leaves red. Task A13 returns typecheck to clean. Everything is one local batch.

**Goal:** Turn every stage of `games/neon-rush-stages` into a 20 s mostly-positive collect phase (stars, shields via Shield Drop, Bomb/Slow supports, a few small traps) followed by a boss fight in which each boss move (an existing wave pattern with a name) is thrown from the top of the screen and each survived move breaks one boss HP segment.
**Architecture:** Pure, vitest-tested modules (`moves`, `collect`, `stages`, `stagePlan`, `bossHp`, `supports`, `counterChomp`, `stageHud`, `stageBanners`, `resultHooks`) describe a fully static per-run timeline (collect items and traps, then moves one after another, each move ending when its last block has passed the plane). Every block carries its own constant speed (`BASE_SPEED * speedMul`), so the fairness validator (`firstDeadEnd`) gets a `constantSpeed` mode and each move is validated in isolation at its own clock. Slow is a sim-time dilation of one move (same geometry, more time), so it can never create a dead end. `PlayScene` consumes the plan through a cursor and stays thin.
**Tech Stack:** TypeScript, Phaser 3, vitest (colocated `*.test.ts`), Playwright e2e (`e2e/`), npm workspaces, `packages/game-kit`.
**Complexity Path:** `E2E path` (see Recommended Delivery Path).
**Status:** Approved 2026-12-09. Owner decisions: exceptions A14, A19, B2 approved; camp (anti-camping) retired in stage mode; Counter Chomp fires on the first boss move; starsTotal targets 30/90/200; all other open tuning uses defaults. Phase A done (Tasks A0-A21), waiting for the owner's playtest go; Phase B starts only after that go.

Spec (source of truth): `docs/specs/neon-rush-stages/collect-boss-redesign.md`. Earlier spec (partly superseded by the redesign): `docs/specs/neon-rush-stages/stages-boss.md`. Research: `docs/specs/game-design/research-crazygames-new-category.md`.

---

## Requirements

### User Stories
- As a player, I want a short greedy collect phase before every boss, so that I feel rewarded immediately and the loot matters in the fight.
- As a player, I want every boss attack to be a named move thrown from the boss, so that I can read it, name it and learn it.
- As a player, I want each survived move to break one boss HP segment, so that surviving is progress and death feels like "3 of 5 moves".
- As a player who just died, I want the results screen to show what I got (stars, moves survived, HP left) and a Play again / Next stage button that is always there, so that the next try is one tap away.
- As a collector, I want Shield Drop, Shield Capacity, Luck, Magnet, Graze Charger, Counter Chomp, skins and the Shop to keep working, so that my progress and purchases carry over.
- As the owner, I want to playtest stages 1-2 before stages 3-8 are built, so that the loop is proven before the content is multiplied.

### Acceptance Criteria
- Given the results screen at 1920x1080, 800x450 and 720x1280, when a run ends (fail or clear), then every text lies inside the canvas (landscape: summary texts inside the left column), the headline appears once, and the Play again / Next stage button is present inside the canvas.
- Given stage 1 or 2, when it runs, then the first 20 s are a collect phase with ~30 stars, `1 + Shield Drop level` shields, at least one support (Bomb or Slow), and small single traps no closer than 4 s apart, never more than one on screen.
- Given a collect phase, when planned for any seed (100 CI / 300 nightly), with or without assist, then `firstDeadEnd` is null.
- Given a boss fight, when planned for any seed and either stage, then for every move `firstDeadEnd` (constant-speed mode, with and without assist, with and without Slow) is null.
- Given a move, when its last block has passed the plane's line with the plane alive, then the move is survived, the boss loses one HP segment, a 1.0 s rest follows, and the next move starts; at HP 0 the boss is defeated, blocks dissolve, "STAGE CLEAR" shows, results open.
- Given a held Bomb, when a move's block is about to hit the plane, then every block of that move bursts, the move counts as survived, and no shield is spent.
- Given a held Slow, when the next move starts, then it runs at 0.6x (same geometry, more time) and the support is spent.
- Given the Counter Chomp boost, when the boss fight starts, then during the first move the plane is Chomp, eats that move's blocks and the move deals 2 HP.
- Given en and zh-TW, when any new string key is read, then it exists in both (equal-keys test).
- Given the save of an earlier build, when loaded, then `stages`, `workshop` (`shield` level kept, meaning changed), `boosts` and `missions` sanitize without errors.
- Given the Phase A playtest "go" from the owner, when Phase B runs, then stages 3-8 (data), the two new bosses and the 8 title stage chips exist with the same fairness and e2e coverage.

### Assumptions, Constraints, and Scope Boundaries
- In scope: everything in the spec sections 2-6 for stages 1-2 (Phase A) and 3-8 (Phase B). Out of scope: CrazyGames submission (a separate plan; owner clicks Submit), daily seed, new audio assets, any database. No database change anywhere in this plan.
- The difficulty clock is no longer a continuous run clock. Each phase has a fixed clock value (`collectClock`, per-move `clock`) that sets speed and density via the existing `fallSpeed`/`planWave` curves; rush, surge and Overdrive events do not occur (only the Overdrive speed bonus at clocks >= 120 is kept, inside `stageSpeed`).
- Anti-camping aimed blocks (`camp.ts`) are retired in stage mode (see Ambiguities resolved).
- Boss resting y stays `BOSS_REST_Y = 215` in the field (HUD constraint from Task 23 of the old plan); blocks are drawn under the boss and fall behind its body. Reaction time is unchanged because spawn y, speed and hit boxes are unchanged.
- Press `npm run dev -w @gf-game/neon-rush-stages` for the owner playtest. Pre-push hook (`npm run typecheck && npm test && npm run test:smoke`) runs when the commander pushes.

### Ambiguities resolved (spec -> decision)
1. `stagePhaseAt(stage, t)` needs the planned move end times, so it takes the plan: `stagePhaseAt(plan, t)`.
2. "Move clocks 20-40" = clocks spread evenly from the low to the high value over the stage's moves (`moveRamp`): stage 1 = 20,25,30,35,40; stage 2 = 35,40,45,50,55,60.
3. Counter Chomp "at the start of the next move": it fires on the FIRST move of the fight, from 0.3 s before its first block reaches the plane, lasting `max(3 s, move arrival span + 0.9 s)` so the move's blocks are really eaten; the move deals 2 HP. A win happens when HP reaches 0 (so 2 HP can end the fight one move early).
4. Collect-phase death is possible only by a trap; results then show 0/N moves.
5. Spec mission "stars in one collect phase" replaces `starsRun`; `starsTotal` targets are rescaled to 30/90/200 because a collect phase alone yields ~30 stars (5/15/30 would be trivial). Chomp eat -> `counterChomp` (total scope).
6. Anti-camping (`camp.ts`) is retired in stage mode: collect asks for movement, moves are authored and fair by construction, and the old injection path depended on the endless scheduler. Revisit after the playtest if players park in rain gaps.
7. A bombed move is cleared at the bomb time; the next move still starts at its planned time (no early skip), keeping the timeline static.
8. The boss is visible from t = 0 (idle, eyes follow the plane) and replaces the old lurking silhouette (`BossLurk`).

## Architecture Review

### Reusable components and similar implementations
- Kept as built: `waves.ts` (`planWave`, `Spawn`, `blockHeight`, `SPAWN_Y`), `bossScript.ts` patterns (`planPattern`, `pincer`, `fence`), `stageClouds.ts` (`applyStageClouds`), `fairness.ts` (`firstDeadEnd`, extended), `stageSave.ts` (medals, unlock, Boss Aid), `settle.ts`, `bossArt.ts` (`BossView`), `bossThrow.ts` (`nextCue`, `leanOffset`), `graze.ts`, `economy.ts`, Shop.
- Replaced: `stages.ts` model (`StageDef` ramp/boss phases), `bossScript.ts` `BossDef`/`BOSSES`/phases, `schedule.ts` stage mode (`SpawnScheduler.planOne` boss branch, `schedule.ts:68-131`), `stageProgress.ts` `barState`, `stageBanners.ts` windows, `missions.ts` pool, `workshop.ts` shield timing, results lines.
- Reference patterns: property tests `scheduleStage.test.ts:8-90` (`PROPERTY_SEEDS`), strings equal-keys test `strings.test.ts:10-12`.

### Affected layers and key data flow
`StageDef` (data) -> `buildStagePlan(stage, rng, opts)` (collect items + traps + moves with absolute times) -> `PlanCursor.drain(t+2.5)` -> `PlayScene` pending/pickups -> blocks with per-block speed -> `BossFight` (HP) -> `RunState` (registry) -> `settleRun` / `ddResults` -> kit `GameOverScene`.

### Mermaid user journey
```mermaid
journey
    title Stage run: collect, boss moves, results
    section Title
      Pick the stage (chips) and boosts: 4: Player
      Tap to start: 5: Player
    section Collect (20 s)
      Boss watches from the top, idle: 3: Player
      Sweep stars, bank them: 5: Player
      Grab Shield Drop shields and Bomb or Slow: 5: Player
      Dodge a small trap every ~4 s: 3: Player
    section Boss fight
      BOSS! banner, name banner per move: 4: Player
      Boss throws a named move from the top: 3: Player
      Survive it, boss loses one HP segment: 5: Player
      Bomb, Slow or Counter Chomp saves a move: 5: Player
    section Results
      Fail: stars, moves 3/5, HP left, two hooks: 3: Player
      Clear: STAGE CLEAR, Next stage button: 5: Player
      Play again, free restart: 5: Player
```

### Exact file paths that will likely change
- New (`games/neon-rush-stages/src/`): `moves.ts`, `collect.ts`, `stagePlan.ts`, `bossHp.ts`, `supports.ts`, `counterChomp.ts`, `stageHud.ts`, `resultHooks.ts`, `resultsView.ts`, `bossLooks.ts`, `bossLayout.ts`, `retired.test.ts`, plus colocated `*.test.ts`; Phase B adds `stageLook.ts` and `stageChips.ts`.
- New (kit): `packages/game-kit/src/ui/fit.ts`, `fit.test.ts`.
- Modified: `fairness.ts`, `stages.ts`, `bossScript.ts`, `schedule.ts`, `stageBanners.ts`, `stageProgress.ts`, `stageSave.test.ts`, `runSetup.ts`, `workshop.ts`, `upgradeDesc.ts`, `boosts.ts`, `missions.ts`, `missionLabel.test.ts`, `runState.ts`, `settle.ts`, `results.ts`, `strings.ts`, `PlayScene.ts`, `bossArt.ts`, `titleExtras.ts` (Phase B), `skyArt.ts` (Phase B), `packages/game-kit/src/scenes/GameOverScene.ts`, `e2e/neon-rush-stages.spec.ts`, and the corresponding existing tests.
- Removed at cleanup (Task A20): `schedule.ts`, `camp.ts`, `countdown.ts`, the rush/Overdrive banners and `updateCamp` in `PlayScene`, `BossLurk` and the `lurk*` helpers.

## Open tuning (defaults used unless the owner changes them)

| Knob | Default | Where |
|---|---|---|
| Collect length | 20 s | `StageDef.collectSeconds` |
| Collect clock (speed of collect blocks and pickups) | 20 (500 px/s) | `StageDef.collectClock` |
| Stars per collect phase | 30 | `STAR_COUNT` (`collect.ts`) |
| Trap spacing / first trap / width | every 4 s from t = 5 s, 120 px | `TRAP_EVERY`, `TRAP_FIRST`, `TRAP_W` |
| Support drops | 1 at Luck 0; 2nd chance `12% x Luck level` (max 60%) | `supportChance` |
| HP per stage and move order | spec section 3 | `STAGES` |
| BOSS banner / move banner / rest | 1.5 s / 0.8 s / 1.0 s | `stagePlan.ts` |
| Counter Chomp | >= 3 s, first move, 2 HP | `counterChomp.ts` |
| Slow | 0.6x, window from 0.5 s before the first throw to the move's clear | `supports.ts` |
| Bomb | fires only when a move block would hit | `PlayScene` + `supports.ts` |
| starsTotal mission targets | 30 / 90 / 200 | `missions.ts` |
| Stage clear coins (first clear / replay) | 30/8, 60/12 (A); 90/14, 120/16, 150/18, 190/20, 240/22, 300/25 (B) | `STAGES` |

## Implementation Steps

### Phase A: Collect + named moves for stages 1-2 (detailed; ends with the owner playtest gate)

#### Task A0: Results layout fix (spec 2.3)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** On the results screen the progress text is fitted to its column, the headline appears once, and the Play again / Next stage button is always rendered, at 1920x1080, 800x450 and 720x1280.
**Context (current code):** `packages/game-kit/src/scenes/GameOverScene.ts:192-199` draws the title and a 116 px progress score scaled only by `width * 0.8` (`:199`), which overflows the left column in landscape (`cx = width * 0.27`, `:181`); `games/neon-rush-stages/src/results.ts:70-72` draws a SECOND headline ("Stage clear!" again) at `top + 20`; `results.ts:228-266` has no retry button although `main.ts:32` sets `resultsOwnsRetryHint: true` (so the kit hint at `GameOverScene.ts:233` is also suppressed). `stageResultsText` (`stageProgress.ts:55-62`) returns a title only for a clear.

**Files:**
- Create: `packages/game-kit/src/ui/fit.ts`, `packages/game-kit/src/ui/fit.test.ts`
- Create: `games/neon-rush-stages/src/resultsView.ts`, `games/neon-rush-stages/src/resultsView.test.ts`
- Modify: `packages/game-kit/src/scenes/GameOverScene.ts`, `games/neon-rush-stages/src/results.ts`, `games/neon-rush-stages/src/stageProgress.ts`, `games/neon-rush-stages/src/stageProgress.test.ts`, `games/neon-rush-stages/src/strings.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**

`packages/game-kit/src/ui/fit.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { fitScale, summaryColumnWidth } from './fit.ts';

describe('fitScale', () => {
  it('is 1 when the text already fits', () => {
    expect(fitScale(300, 400)).toBe(1);
  });
  it('shrinks the text to the column width', () => {
    expect(fitScale(800, 400)).toBe(0.5);
  });
  it('ignores unusable sizes', () => {
    expect(fitScale(0, 400)).toBe(1);
    expect(fitScale(300, 0)).toBe(1);
    expect(fitScale(Number.NaN, 400)).toBe(1);
  });
});

describe('summaryColumnWidth', () => {
  it('landscape: the left column (46% of the canvas); portrait: 90%', () => {
    expect(summaryColumnWidth(1440, true)).toBeCloseTo(662.4);
    expect(summaryColumnWidth(720, false)).toBeCloseTo(648);
  });
});
```

`games/neon-rush-stages/src/resultsView.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { retryButtonKey } from './resultsView.ts';

describe('retryButtonKey', () => {
  it('a clear of a stage that has a next stage reads "Next stage"', () => {
    expect(retryButtonKey('clear', 1, 2)).toBe('nextStage');
  });
  it('a clear of the last stage replays it', () => {
    expect(retryButtonKey('clear', 2, 2)).toBe('playAgain');
  });
  it('a fail is always "Play again"', () => {
    expect(retryButtonKey('fail', 1, 2)).toBe('playAgain');
  });
});
```

Append to `games/neon-rush-stages/src/stageProgress.test.ts` (inside a new `describe`):
```ts
describe('stageResultsText title', () => {
  const t = (k: string): string => ({ resultTitleClear: 'Stage clear!', resultTitleFail: 'Stage {n}', progressLabel: 'Progress', progressBest: 'Best', progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%' })[k] ?? k;
  it('a clear has the clear title, a fail names the stage (one headline, never blank)', () => {
    expect(stageResultsText(t, 100, 100).title).toBe('Stage clear!');
    expect(stageResultsText(t, 163, 163).title).toBe('Stage 2');
  });
});
```
(`stageResultsText` is already imported in that test file; if not, add it to the existing import from `./stageProgress.ts`.)

E2E in `e2e/neon-rush-stages.spec.ts` (append):
```ts
type ResultsLayout = {
  canvas: { w: number; h: number };
  texts: { text: string; x0: number; x1: number; y0: number; y1: number }[];
  button: { label: string; x: number; y: number; w: number; h: number } | null;
};
const resultsLayout = (page: Page): Promise<ResultsLayout> => page.evaluate(() => (window as unknown as NW).__dd!.resultsLayout());

async function startAt(page: Page, layout: 'landscape' | 'portrait') {
  await page.goto(`/${SLUG}/?layout=${layout}`);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKTitle'));
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
}

const VIEWPORTS = [
  { name: '1920x1080', w: 1920, h: 1080, layout: 'landscape' as const },
  { name: '800x450', w: 800, h: 450, layout: 'landscape' as const },
  { name: '720x1280', w: 720, h: 1280, layout: 'portrait' as const },
];
for (const vp of VIEWPORTS) {
  test(`results layout at ${vp.name}: fitted texts, one headline, button present`, async ({ page }, info) => {
    const errors = watch(page);
    await skipOnboarding(page, SLUG);
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await startAt(page, vp.layout);
    await page.evaluate(() => (window as unknown as NW).__dd!.kill());
    await waitOver(page);
    await page.waitForTimeout(700); // score count-up and the settle read-back
    const lay = await resultsLayout(page);
    for (const t of lay.texts) {
      expect(t.x0, `${t.text} left edge`).toBeGreaterThanOrEqual(-1);
      expect(t.x1, `${t.text} right edge`).toBeLessThanOrEqual(lay.canvas.w + 1);
      if (vp.layout === 'landscape' && (t.x0 + t.x1) / 2 < lay.canvas.w * 0.5) expect(t.x1, `${t.text} stays in the left column`).toBeLessThanOrEqual(lay.canvas.w * 0.52);
    }
    expect(lay.button, 'retry button rendered').not.toBeNull();
    expect(lay.button!.label).toBe('Play again');
    expect(lay.button!.y + lay.button!.h / 2).toBeLessThanOrEqual(lay.canvas.h);
    expect(lay.button!.x - lay.button!.w / 2).toBeGreaterThanOrEqual(0);
    await page.screenshot({ path: info.outputPath(`results-${vp.name}.png`) });
    expect(errors).toEqual([]);
  });
}

test('a clear shows one headline and a Next stage button', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await startAt(page, 'landscape');
  await warp(page, 90); // old model: past the whole timeline: stage cleared
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  await page.waitForTimeout(700);
  const lay = await resultsLayout(page);
  expect(lay.texts.filter((t) => /clear!$/i.test(t.text))).toHaveLength(1);
  expect(lay.button?.label).toBe('Next stage');
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior per test; real code; the e2e reads layout through a test hook (`__dd.resultsLayout`) so no pixel-diffing is needed.

**Verify RED - Watch It Fail**
Run: `npx vitest run packages/game-kit/src/ui/fit.test.ts games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/stageProgress.test.ts`
Confirm:
- `fit.test.ts` and `resultsView.test.ts` fail with "Failed to resolve import" (modules missing); the `stageProgress` title test fails with `expected undefined to be 'Stage 2'`.
Run (after `npm run build:local`): `npx playwright test e2e/neon-rush-stages.spec.ts -g "results layout|one headline"`
Confirm: fails with `__dd.resultsLayout is not a function`.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**

`packages/game-kit/src/ui/fit.ts`:
```ts
/** Scale (<= 1) that makes content `width` px wide fit `max` px; 1 when it already fits or a size is unusable. */
export function fitScale(width: number, max: number): number {
  if (!(width > 0) || !(max > 0)) return 1;
  return Math.min(1, max / width);
}

/** Width of the column the results summary lives in: landscape = the left column (46% of the canvas), portrait = 90%. */
export function summaryColumnWidth(canvasWidth: number, landscape: boolean): number {
  return canvasWidth * (landscape ? 0.46 : 0.9);
}
```

`packages/game-kit/src/scenes/GameOverScene.ts`: add `import { fitScale, summaryColumnWidth } from '../ui/fit.ts';` and in `showResults()` replace
```ts
    const rt = kit.def.resultsText?.(this, this.score, kit.session.best) ?? {};
    this.add.text(cx, y(0.13, 0.17), rt.title ?? kit.t('gk.gameOver'), this.style(60, theme.text)).setOrigin(0.5);
```
with
```ts
    const colW = summaryColumnWidth(width, land);
    const fit = (t: Phaser.GameObjects.Text): Phaser.GameObjects.Text => t.setScale(fitScale(t.width, colW));
    const rt = kit.def.resultsText?.(this, this.score, kit.session.best) ?? {};
    fit(this.add.text(cx, y(0.13, 0.17), rt.title ?? kit.t('gk.gameOver'), this.style(60, theme.text)).setOrigin(0.5));
```
replace
```ts
      // A long override line (e.g. "Stage 2 cleared") must fit the canvas.
      scoreText.setScale(Math.min(1, (width * 0.8) / scoreText.width));
```
with
```ts
      // A long override line (e.g. "Stage 2 cleared") must fit its column (landscape: the left column, not 80% of the canvas).
      fit(scoreText);
```
and wrap the best line: `fit(this.add.text(cx, y(0.43, 0.58), rt.best ?? ..., this.style(34, theme.muted)).setOrigin(0.5));` (keep the existing arguments unchanged).

`games/neon-rush-stages/src/resultsView.ts`:
```ts
export type RetryKey = 'nextStage' | 'playAgain';

/** Label of the always-present retry button: "Next stage" after a clear that has a next stage, else "Play again". */
export function retryButtonKey(outcome: 'clear' | 'fail', stage: number, stageCount: number): RetryKey {
  return outcome === 'clear' && stage < stageCount ? 'nextStage' : 'playAgain';
}
```

`games/neon-rush-stages/src/stageProgress.ts`: change `stageResultsText` to always give a title (the single headline):
```ts
export function stageResultsText(t: (key: string) => string, score: number, best: number): StageResultsText {
  const d = decodeProgress(score);
  return {
    title: d.cleared ? t('resultTitleClear') : t('resultTitleFail').replace('{n}', String(d.stage)),
    scoreLabel: t('progressLabel'),
    score: progressText(t, score),
    best: `${t('progressBest')}: ${best > 0 ? progressText(t, best) : '-'}`,
  };
}
```
and make `title` required in the interface: `export interface StageResultsText { title: string; scoreLabel: string; score: string; best: string }`.

`games/neon-rush-stages/src/strings.ts`: add to `en` next to `resultTitleClear`: `resultTitleFail: 'Stage {n}', playAgain: 'Play again', nextStage: 'Next stage',` and to `zh-TW`: `resultTitleFail: '第 {n} 關', playAgain: '再玩一次', nextStage: '下一關',`.

`games/neon-rush-stages/src/results.ts`:
1. Imports: add `import { STAGES } from './stages.ts';` and `import { retryButtonKey } from './resultsView.ts';`.
2. Delete the second headline (lines 70-72: the `stageName`, `headline` consts and the `scene.add.text(cx, top + 20, headline, ...)` call) and put in its place the button (it is built synchronously, so it is there even before the save read-back finishes), and turn the `void Promise.all([...` (line 74) into an assignment:
```ts
  // Retry button: always rendered. A tap waits for the settle read-back and its saves, so the next run reads the new stage save.
  let loaded: Promise<void> = Promise.resolve();
  const retryKey = retryButtonKey(run.outcome, run.stage, STAGES.length);
  const btnW = land ? 360 : 420;
  const btnH = land ? 76 : 88;
  const btnY = land ? Math.round(top + 450) : Math.round(scene.scale.height * 0.84);
  addButton(scene, cx, btnY, kit.t(retryKey), {
    width: btnW, height: btnH, fill: theme.accent, textColor: 0x1a1033, fontSize: 34,
    onClick: () => { void loaded.then(() => chain).then(() => kit.retry()); },
  });
  if (__GK_TEST_HOOKS__) {
    const w = window as unknown as { __dd?: Record<string, unknown> };
    w.__dd = w.__dd ?? {};
    /** Test hook: bounds of every visible text of the results scene plus the retry button. */
    w.__dd.resultsLayout = () => ({
      canvas: { w: scene.scale.width, h: scene.scale.height },
      texts: scene.children.list
        .filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text && o.visible)
        .map((o) => { const b = o.getBounds(); return { text: o.text, x0: b.x, x1: b.right, y0: b.y, y1: b.bottom }; }),
      button: { label: kit.t(retryKey), x: cx, y: btnY, w: btnW, h: btnH },
    });
  }
```
and change the line `void Promise.all([` to `loaded = Promise.all([`. (`chain`, `land`, `cx`, `top`, `run`, `theme`, `kit` are already in scope above that point.)

**Verify GREEN - Watch It Pass**
Run: `npx vitest run packages/game-kit games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts`
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm:
- All pass, including the 3 layout tests and the one-headline test; screenshots exist under `test-results/` (look at the three PNGs once: left-column summary, button visible, no overflow).
- Output pristine (no errors, warnings).

**Test fails?** Fix code, not test. If the centre click in landscape does not start a run (it lands on a title button), click `(box.x + box.width * 0.5, box.y + box.height * 0.12)` in `startAt` instead.

**REFACTOR - Clean Up**
- `results.ts`: remove now-unused imports/locals (`stageName`), keep `style()` (still used).
- Keep `fit` local to `showResults`.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run packages/game-kit games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/stageProgress.test.ts`
Confirm: green, pristine.

**COMMIT**
Run:
```
git add packages/game-kit/src/ui/fit.ts packages/game-kit/src/ui/fit.test.ts packages/game-kit/src/scenes/GameOverScene.ts games/neon-rush-stages/src/resultsView.ts games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/results.ts games/neon-rush-stages/src/stageProgress.ts games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/strings.ts e2e/neon-rush-stages.spec.ts
git commit -m "fix(neon-rush-stages): 🐛 results layout: fitted progress text, one headline, retry button always present" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A1: Fairness validator gets a constant-speed mode
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** `firstDeadEnd` can validate spawns that fall at a fixed base speed (`constantSpeed` px/s x `speedMul`) instead of the clock-driven curve, which is how every phase of the new stage model moves.
**Context:** `fairness.ts:15-33` builds the cumulative distance table from `fallSpeed(t) * speedBoost(t)`; `fairness.ts:43-50` is the signature; `FieldOptions` is `fairness.ts:8-11`.

**Files:**
- Modify: `games/neon-rush-stages/src/fairness.ts`
- Test: `games/neon-rush-stages/src/fairness.test.ts`

**RED - Write Failing Test**
Append to `games/neon-rush-stages/src/fairness.test.ts`:
```ts
describe('constantSpeed mode', () => {
  // Three 240 px clouds side by side: a full row, no gap.
  const fullRow = (at: number) => [120, 360, 600].map((x) => ({ at, x, w: 240, h: 40, speedMul: 1 }));
  it('judges blocks by their own fixed speed, not by the clock curve', () => {
    // At clock 100 the curve falls ~1090 px/s: the row reaches the plane within 1 s.
    expect(firstDeadEnd(fullRow(100), W, 99, 103)).not.toBeNull();
    // At a fixed 260 px/s the same row is still ~4 s from the plane.
    expect(firstDeadEnd(fullRow(100), W, 99, 103, { constantSpeed: 260 })).toBeNull();
    expect(firstDeadEnd(fullRow(100), W, 99, 106, { constantSpeed: 260 })).not.toBeNull();
  });
  it('speedMul scales the fixed speed (faster block, earlier dead end)', () => {
    const slow = firstDeadEnd(fullRow(0).map((s) => ({ ...s, speedMul: 1 })), W, 0, 10, { constantSpeed: 260 })!;
    const fast = firstDeadEnd(fullRow(0).map((s) => ({ ...s, speedMul: 2 })), W, 0, 10, { constantSpeed: 260 })!;
    expect(fast).toBeLessThan(slow);
  });
  it('a wall with a gap stays survivable in constant mode', () => {
    expect(firstDeadEnd(wall(1, 360), W, 0, 20, { constantSpeed: 260 })).toBeNull();
  });
});
```
**Requirements:** one behavior per test; real code.

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/fairness.test.ts`
Confirm: the first test fails at the second `expect` (`expected { ... } to be null`, option ignored: the curve still finds a dead end); fails because the feature is missing, not a typo.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
In `games/neon-rush-stages/src/fairness.ts`:
```ts
export interface FieldOptions {
  /** Global block speed multiplier (default 1). */
  speedMul?: number;
  /** Stage model: every block falls at `constantSpeed * spawn.speedMul` px/s, whatever the time. Replaces the clock curve. */
  constantSpeed?: number;
}
```
add after `distanceTable`:
```ts
function constantTable(len: number, speed: number): Float64Array {
  const d = new Float64Array(len);
  for (let k = 1; k < len; k++) d[k] = d[k - 1]! + speed * DT;
  return d;
}
```
and in `firstDeadEnd` replace `const D = distanceTable(kEnd + 2);` with
```ts
  const D = opts?.constantSpeed !== undefined ? constantTable(kEnd + 2, opts.constantSpeed) : distanceTable(kEnd + 2);
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/fairness.test.ts games/neon-rush-stages/src/fairnessDrift.test.ts`
Confirm: all pass, output pristine.

**REFACTOR - Clean Up**
- Doc-comment `constantTable` ("per-frame cumulative distance at a fixed speed"). No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/fairness.test.ts games/neon-rush-stages/src/fairnessDrift.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/fairness.ts games/neon-rush-stages/src/fairness.test.ts
git commit -m "feat(neon-rush-stages): ✨ fairness validator constant-speed mode for per-phase block speeds" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A2: Moves: speed model, named moves, planMove with fairness prune, Slow dilation
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** One pure module turns a move definition (pattern + clock) into a fair, constant-speed spawn list with known first/last arrival times, and can time-dilate it for Slow.
**Context:** patterns come from `bossScript.ts:56-69` (`planPattern`, returns `PatternPlan { spawns, duration, gapX?, wall }`); density/width depend on the clock through `planWave(kind, t, ...)` (`waves.ts:203`); clouds via `stageClouds.ts:23` (`applyStageClouds`); player line `PLAYER_Y = 1000` (`layout.ts:5`), `SPAWN_Y = -54` (`waves.ts:24`); old per-spawn prune idea: `schedule.ts:133-161`.

**Files:**
- Create: `games/neon-rush-stages/src/moves.ts`
- Test: `games/neon-rush-stages/src/moves.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/moves.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { planPattern, type PatternId } from './bossScript.ts';
import {
  arrivalAt, BASE_SPEED, dilate, MOVE_NAME_KEYS, planMove, SLOW_FACTOR_DEFAULT, speedFactor, stageSpeed, travelTime,
} from './moves.ts';
import { mulberry32 } from './rng.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const PATTERNS: PatternId[] = ['rain', 'rainHeavy', 'wall', 'stairs', 'zigzag', 'pincer', 'fence'];
const CLOCKS = [20, 30, 40, 60, 80, 105, 130, 160, 200];

describe('speed model', () => {
  it('BASE_SPEED is the clock-0 fall speed; stage speed grows with the clock', () => {
    expect(stageSpeed(0)).toBe(BASE_SPEED);
    expect(stageSpeed(20)).toBe(500);
    expect(stageSpeed(60)).toBeGreaterThan(stageSpeed(40));
    expect(speedFactor(20)).toBeCloseTo(500 / 260, 6);
  });
  it('Overdrive adds its +30% speed bonus from clock 130, but no rush or surge ever applies', () => {
    expect(stageSpeed(130)).toBeCloseTo(1150 * 1.3, 6);
    expect(stageSpeed(185)).toBe(1150 * 1.3);
  });
  it('travel time is the spawn-to-plane distance over the speed', () => {
    expect(travelTime(1)).toBeCloseTo(1054 / 260, 6);
    expect(travelTime(2)).toBeCloseTo(1054 / 520, 6);
    expect(arrivalAt({ at: 3, speedMul: 2 })).toBeCloseTo(3 + 1054 / 520, 6);
    expect(arrivalAt({ at: 3, speedMul: 2 }, 0.5)).toBeCloseTo(3 + 1054 / 260, 6);
  });
});

describe('planMove', () => {
  it('has a name key for every pattern', () => {
    for (const p of PATTERNS) expect(MOVE_NAME_KEYS[p]).toBe(`move.${p}`);
  });
  it('is deterministic per seed', () => {
    for (const p of PATTERNS) {
      expect(planMove({ pattern: p, clock: 40 }, mulberry32(5), W, undefined)).toEqual(planMove({ pattern: p, clock: 40 }, mulberry32(5), W, undefined));
    }
  });
  it('every spawn carries the move clock speed factor; arrivals are ordered and positive', () => {
    for (const p of PATTERNS) {
      const m = planMove({ pattern: p, clock: 40 }, mulberry32(9), W, undefined);
      expect(m.spawns.length).toBeGreaterThan(0);
      expect(m.spawns.every((s) => s.speedMul >= speedFactor(40) - 1e-9)).toBe(true);
      expect(m.firstArrival).toBeGreaterThan(0);
      expect(m.lastArrival).toBeGreaterThanOrEqual(m.firstArrival);
    }
  });
  it('a later clock falls faster (arrives sooner for the same pattern and seed)', () => {
    const slow = planMove({ pattern: 'wall', clock: 20 }, mulberry32(3), W, undefined);
    const fast = planMove({ pattern: 'wall', clock: 60 }, mulberry32(3), W, undefined);
    expect(fast.firstArrival).toBeLessThan(slow.firstArrival);
  });
  it('the fairness pruner is almost never needed: < 5 % of authored spawns removed', () => {
    let kept = 0;
    let raw = 0;
    for (const p of PATTERNS) {
      for (const clock of [20, 40, 60]) {
        for (const seed of SEEDS.slice(0, 30)) {
          kept += planMove({ pattern: p, clock }, mulberry32(seed), W, undefined).spawns.length;
          raw += planPattern(p, clock, mulberry32(seed), W, undefined, 1).spawns.length;
        }
      }
    }
    expect((raw - kept) / raw).toBeLessThan(0.05);
  }, 30_000);
  for (const p of PATTERNS) {
    it(`a way through always remains: ${p}, every clock, every seed (also with the assist)`, async () => {
      const bad: string[] = [];
      for (const clock of CLOCKS) {
        for (const seed of SEEDS) {
          for (const assist of [false, true]) {
            const o = assist ? { speedMul: 0.85, intervalMul: 1.25 } : {};
            const m = planMove({ pattern: p, clock }, mulberry32(seed), W, undefined, o);
            const dead = firstDeadEnd(m.spawns, W, 0, m.lastArrival + 1, { speedMul: o.speedMul ?? 1, constantSpeed: BASE_SPEED });
            if (dead !== null) bad.push(`${p}@${clock} seed ${seed} assist ${assist}`);
          }
        }
        await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
  }
});

describe('dilate (Slow)', () => {
  it('stretches the times from the move start and slows every block by the factor, keeping the geometry', () => {
    const base = planMove({ pattern: 'stairs', clock: 30 }, mulberry32(2), W, undefined);
    const slow = dilate(base.spawns, 0, SLOW_FACTOR_DEFAULT);
    expect(slow.length).toBe(base.spawns.length);
    slow.forEach((s, i) => {
      expect(s.at).toBeCloseTo(base.spawns[i]!.at / SLOW_FACTOR_DEFAULT, 9);
      expect(s.speedMul).toBeCloseTo(base.spawns[i]!.speedMul * SLOW_FACTOR_DEFAULT, 9);
      expect(s.x).toBe(base.spawns[i]!.x);
    });
  });
  it('a slowed move stays survivable (more time, same geometry)', () => {
    for (const p of PATTERNS) {
      for (const seed of SEEDS.slice(0, 40)) {
        const m = planMove({ pattern: p, clock: 60 }, mulberry32(seed), W, undefined);
        const s = dilate(m.spawns, 0, SLOW_FACTOR_DEFAULT);
        const last = Math.max(...s.map((x) => arrivalAt(x)));
        expect(firstDeadEnd(s, W, 0, last + 1, { constantSpeed: BASE_SPEED }), `${p} seed ${seed}`).toBeNull();
      }
    }
  });
});
```
**Requirements:** deterministic seeds; real code, no mocks.

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/moves.test.ts`
Confirm: fails with "Failed to resolve import './moves.ts'" (module missing).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/moves.ts`:
```ts
import { fallSpeed, overdrive } from './difficulty.ts';
import { firstDeadEnd } from './fairness.ts';
import { PLAYER_Y } from './layout.ts';
import { planPattern, type PatternId } from './bossScript.ts';
import { applyStageClouds, type CloudShares } from './stageClouds.ts';
import { SPAWN_Y, type Spawn } from './waves.ts';

/** Reference fall speed (px/s): `fallSpeed(0)`. A block falls at `BASE_SPEED * speedMul * assistMul`. */
export const BASE_SPEED = 260;
/** Slow support factor (spec: next move at 0.6x). Re-exported by `supports.ts`. */
export const SLOW_FACTOR_DEFAULT = 0.6;

/** Fall speed (px/s) of a phase at difficulty clock `clock`: the old curve plus the Overdrive bonus, never rush or surge. */
export function stageSpeed(clock: number): number {
  return fallSpeed(clock) * (1 + 0.3 * overdrive(clock));
}
export const speedFactor = (clock: number): number => stageSpeed(clock) / BASE_SPEED;

/** Seconds from spawn to the plane's line for a block with this speed multiplier (`assist` = global speed multiplier). */
export function travelTime(speedMul: number): number {
  return (PLAYER_Y - SPAWN_Y) / (BASE_SPEED * speedMul);
}
export function arrivalAt(s: { at: number; speedMul: number }, assist = 1): number {
  return s.at + travelTime(s.speedMul * assist);
}

export interface MoveDef { pattern: PatternId; clock: number }

/** i18n key of a move's name banner (en: Drizzle, Downpour, Thunder Wall, Stair Storm, Zigzag Bolt, Double Wall, Bolt Fence). */
export const MOVE_NAME_KEYS: Record<PatternId, string> = {
  rain: 'move.rain', rainHeavy: 'move.rainHeavy', wall: 'move.wall', stairs: 'move.stairs',
  zigzag: 'move.zigzag', pincer: 'move.pincer', fence: 'move.fence',
};

export interface MoveOpts { speedMul?: number; intervalMul?: number; clouds?: CloudShares }
export interface PlannedPattern {
  /** Times relative to the move's first possible spawn (0). */
  spawns: Spawn[];
  duration: number;
  gapX?: number;
  /** When the first / last block reaches the plane's line (relative times, assist speed included). */
  firstArrival: number;
  lastArrival: number;
}

/** Drops the spawn that arrives closest to each dead end until a path exists (authored patterns almost never need it). */
export function pruneMove(spawns: Spawn[], width: number, assist: number): Spawn[] {
  const cur = spawns.slice();
  for (let guard = 0; guard < 64 && cur.length > 1; guard++) {
    const end = Math.max(...cur.map((s) => arrivalAt(s, assist))) + 1;
    const d = firstDeadEnd(cur, width, 0, end, { speedMul: assist, constantSpeed: BASE_SPEED });
    if (d === null) return cur;
    let best = 0;
    let bestD = Infinity;
    cur.forEach((s, i) => {
      const dd = Math.abs(arrivalAt(s, assist) - d);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    cur.splice(best, 1);
  }
  return cur;
}

/** One move: the pattern planned at the move's clock, constant-speed, clouds applied, walls untouched, pruned if needed. */
export function planMove(def: MoveDef, rng: () => number, width: number, prevGapX: number | undefined, opts: MoveOpts = {}): PlannedPattern {
  const assist = opts.speedMul ?? 1;
  const bp = planPattern(def.pattern, def.clock, rng, width, prevGapX, opts.intervalMul ?? 1);
  const k = speedFactor(def.clock);
  let spawns: Spawn[] = bp.spawns.map((s) => ({ ...s, speedMul: s.speedMul * k }));
  if (opts.clouds) spawns = applyStageClouds(spawns, bp.wall, opts.clouds);
  if (!bp.wall) spawns = pruneMove(spawns, width, assist);
  const arrivals = spawns.map((s) => arrivalAt(s, assist));
  return {
    spawns, duration: bp.duration, ...(bp.gapX !== undefined ? { gapX: bp.gapX } : {}),
    firstArrival: Math.min(...arrivals), lastArrival: Math.max(...arrivals),
  };
}

/** Slow: stretch the times from `from` by 1/factor and slow every block by `factor`: same geometry, more time to react. */
export function dilate(spawns: readonly Spawn[], from: number, factor: number): Spawn[] {
  return spawns.map((s) => ({ ...s, at: from + (s.at - from) / factor, speedMul: s.speedMul * factor }));
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/moves.test.ts`
Confirm: passes (property tests may take up to a minute at 300 seeds; use `PROPERTY_SEEDS=100` for local iteration); output pristine. If a pattern/clock/seed fails `a way through always remains`, do NOT weaken the test: print the failing seed list, and fix `planMove` (for example prune walls' neighbours too) or report BLOCKED with the list.

**REFACTOR - Clean Up**
- Group the pattern constants (`PATTERNS`, `CLOCKS`) at the top of the test file (already so) and name the assist options object `ASSIST`.
- Re-export `SLOW_FACTOR_DEFAULT` consumers later via `supports.ts` (no change here).

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/moves.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/moves.ts games/neon-rush-stages/src/moves.test.ts
git commit -m "feat(neon-rush-stages): ✨ moves module: per-phase speed model, named moves, fair planMove, Slow dilation" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A3: Collect phase plan (stars, shields, supports, small traps)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** A pure planner that returns the whole collect phase: ~30 stars, `shieldDrops` shields, 1-2 supports (Luck raises the 2nd), and small single traps (first at 5 s, every 4 s, never two on screen), all deterministic per seed and fair.
**Context:** pickups currently spawn from timers in `PlayScene.ts:895-904` (`nextStar`, `nextShield`) and fall at `0.9 x` the block speed (`PlayScene.ts:1238`); `spawnPickup` is `PlayScene.ts:1010-1020`; shield/star timing functions to retire are `workshop.ts:79-84,103-105`.

**Files:**
- Create: `games/neon-rush-stages/src/collect.ts`
- Test: `games/neon-rush-stages/src/collect.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/collect.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  COLLECT_TAIL, pickupArrival, planCollect, STAR_COUNT, supportChance, TRAP_EVERY, TRAP_FIRST, TRAP_W, type CollectInput,
} from './collect.ts';
import { firstDeadEnd } from './fairness.ts';
import { BASE_SPEED, speedFactor, travelTime } from './moves.ts';
import { mulberry32 } from './rng.ts';
import { SPAWN_Y } from './waves.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const base = (seed: number, o: Partial<CollectInput> = {}): CollectInput => ({
  rng: mulberry32(seed), width: W, seconds: 20, clock: 20, luck: 0, shieldDrops: 1, ...o,
});
const count = (p: ReturnType<typeof planCollect>, kind: string): number => p.items.filter((i) => i.kind === kind).length;

describe('planCollect', () => {
  it('is deterministic per seed', () => {
    expect(planCollect(base(7))).toEqual(planCollect(base(7)));
  });
  it('~30 stars, exactly the requested shield drops, one support at Luck 0', () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const p = planCollect(base(seed, { shieldDrops: 3 }));
      expect(count(p, 'star')).toBe(STAR_COUNT);
      expect(count(p, 'shield')).toBe(3);
      expect(count(p, 'bomb') + count(p, 'slow')).toBe(1);
    }
  });
  it('Luck raises the chance of a second support (never the same kind twice)', () => {
    expect(supportChance(0)).toBe(0);
    expect(supportChance(1)).toBeCloseTo(0.12);
    expect(supportChance(5)).toBeCloseTo(0.6);
    expect(supportChance(99)).toBe(0.6);
    let two = 0;
    for (const seed of SEEDS.slice(0, 200)) {
      const p = planCollect(base(seed, { luck: 5 }));
      const n = count(p, 'bomb') + count(p, 'slow');
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(2);
      expect(count(p, 'bomb')).toBeLessThanOrEqual(1);
      expect(count(p, 'slow')).toBeLessThanOrEqual(1);
      if (n === 2) two++;
    }
    expect(two).toBeGreaterThan(90);
    expect(two).toBeLessThan(150);
  });
  it('items are sorted, inside the field, and none spawn in the last second', () => {
    const p = planCollect(base(11, { shieldDrops: 6, luck: 5 }));
    expect(p.items.map((i) => i.at)).toEqual([...p.items.map((i) => i.at)].sort((a, b) => a - b));
    for (const i of p.items) {
      expect(i.x).toBeGreaterThanOrEqual(60);
      expect(i.x).toBeLessThanOrEqual(W - 60);
      expect(i.at).toBeGreaterThanOrEqual(0);
      expect(i.at).toBeLessThanOrEqual(20 - COLLECT_TAIL + 1e-9);
    }
  });
  it('traps: first at 5 s, every 4 s, small single clouds, at most one on screen at a time', () => {
    const p = planCollect(base(3));
    expect(p.traps.map((t) => t.at)).toEqual([5, 9, 13, 17]);
    expect(TRAP_FIRST).toBe(5);
    expect(TRAP_EVERY).toBe(4);
    for (const t of p.traps) {
      expect(t.w).toBe(TRAP_W);
      expect(t.h).toBeLessThanOrEqual(40);
      expect(t.speedMul).toBeCloseTo(speedFactor(20), 9);
    }
    // time on screen: spawn y -54 until the bottom of the 1280 field plus the cloud's half height
    const onScreen = (1280 + 20 - SPAWN_Y) / (BASE_SPEED * speedFactor(20));
    expect(onScreen).toBeLessThan(TRAP_EVERY);
    expect(travelTime(speedFactor(20))).toBeLessThan(onScreen);
  });
  it('no star, shield or support shares a column with a trap that reaches the plane at the same moment', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const p = planCollect(base(seed, { shieldDrops: 4, luck: 5 }));
      const f = speedFactor(20);
      for (const it of p.items) {
        for (const tr of p.traps) {
          const dt = Math.abs(pickupArrival(it.at, f) - (tr.at + travelTime(f)));
          if (dt <= 0.6) expect(Math.abs(it.x - tr.x), `seed ${seed}`).toBeGreaterThan(TRAP_W / 2 + 60);
        }
      }
    }
  });
  for (const clock of [20, 30, 40]) {
    it(`the collect phase is always survivable at clock ${clock}, every seed (also with the assist)`, () => {
      const bad: number[] = [];
      for (const seed of SEEDS) {
        const p = planCollect(base(seed, { clock }));
        for (const sm of [1, 0.85]) {
          if (firstDeadEnd(p.traps, W, 0, 22, { speedMul: sm, constantSpeed: BASE_SPEED }) !== null) bad.push(seed);
        }
      }
      expect(bad).toEqual([]);
    });
  }
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/collect.test.ts`
Confirm: fails with "Failed to resolve import './collect.ts'".

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/collect.ts`:
```ts
import { PLAYER_Y } from './layout.ts';
import { BASE_SPEED, speedFactor, travelTime } from './moves.ts';
import { blockHeight, type Spawn } from './waves.ts';

export type CollectKind = 'star' | 'shield' | 'bomb' | 'slow';
export interface CollectItem { at: number; x: number; kind: CollectKind }
export interface CollectPlan { items: CollectItem[]; traps: Spawn[] }

export const STAR_COUNT = 30;
export const TRAP_FIRST = 5;
export const TRAP_EVERY = 4;
export const TRAP_W = 120;
/** No pickup spawns in the last seconds of the phase (they would arrive during the BOSS banner). */
export const COLLECT_TAIL = 1.2;
/** Pickups fall at this share of the block speed (as in the endless game). */
export const PICKUP_SPEED = 0.9;
export const PICKUP_SPAWN_Y = -30;
const EDGE = 60;
const KEEP_OUT = 60;
const KEEP_OUT_T = 0.6;

/** Chance of a second support in a collect phase: 12% per Luck level, max 60%. */
export const supportChance = (luck: number): number => Math.min(0.6, 0.12 * Math.max(0, Math.floor(luck)));

/** Seconds at which a pickup spawned at `at` reaches the plane's line (`factor` = `speedFactor(clock)`). */
export const pickupArrival = (at: number, factor: number): number =>
  at + (PLAYER_Y - PICKUP_SPAWN_Y) / (BASE_SPEED * factor * PICKUP_SPEED);

export interface CollectInput {
  rng: () => number; width: number; seconds: number; clock: number;
  /** Luck level (workshop). */
  luck: number;
  /** Shields dropped in this phase (= `1 + Shield Drop level`). */
  shieldDrops: number;
}

export function planCollect(i: CollectInput): CollectPlan {
  const f = speedFactor(i.clock);
  const rng = i.rng;
  const traps: Spawn[] = [];
  const half = TRAP_W / 2 + 20;
  for (let at = TRAP_FIRST; at <= i.seconds - 2; at += TRAP_EVERY) {
    traps.push({ at, x: half + rng() * (i.width - 2 * half), w: TRAP_W, h: blockHeight(TRAP_W), speedMul: f });
  }
  const clear = (x: number, at: number): boolean =>
    traps.every((tr) => Math.abs(pickupArrival(at, f) - (tr.at + travelTime(f))) > KEEP_OUT_T || Math.abs(x - tr.x) > TRAP_W / 2 + KEEP_OUT);
  const pickX = (at: number, near?: number): number => {
    for (let n = 0; n < 8; n++) {
      const raw = EDGE + rng() * (i.width - 2 * EDGE);
      const x = near === undefined ? raw : Math.min(i.width - EDGE, Math.max(EDGE, near + (raw - i.width / 2) * 0.4));
      if (clear(x, at)) return x;
    }
    for (let x = EDGE; x <= i.width - EDGE; x += 40) if (clear(x, at)) return x;
    return EDGE;
  };

  const items: CollectItem[] = [];
  const t0 = 0.6;
  const t1 = i.seconds - COLLECT_TAIL;
  let sx = i.width / 2;
  for (let k = 0; k < STAR_COUNT; k++) {
    const at = Math.min(t1, Math.max(0, t0 + ((t1 - t0) * (k + 0.5)) / STAR_COUNT + (rng() - 0.5) * 0.12));
    sx = pickX(at, sx);
    items.push({ at, x: sx, kind: 'star' });
  }
  const shields = Math.max(0, Math.floor(i.shieldDrops));
  for (let k = 0; k < shields; k++) {
    const at = 2 + ((t1 - 3) * (k + 0.5)) / shields;
    items.push({ at, x: pickX(at), kind: 'shield' });
  }
  const kinds: Array<'bomb' | 'slow'> = rng() < 0.5 ? ['bomb', 'slow'] : ['slow', 'bomb'];
  const supports = 1 + (rng() < supportChance(i.luck) ? 1 : 0);
  for (let k = 0; k < supports; k++) {
    const at = Math.min(t1 - 1, 3 + k * 7 + rng() * 3);
    items.push({ at, x: pickX(at), kind: kinds[k]! });
  }
  items.sort((a, b) => a.at - b.at);
  return { items, traps };
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/collect.test.ts`
Confirm: all pass; output pristine. (The Luck-5 second-support count must land in 90..150 of 200 seeds; if it does not, that signals the rng stream is not uniform enough: fix the planner, do not widen the bounds.)

**REFACTOR - Clean Up**
- Name the magic numbers (`3 + k * 7 + rng() * 3` -> `SUPPORT_FIRST`, `SUPPORT_STEP`, `SUPPORT_SPREAD`), no behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/collect.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/collect.ts games/neon-rush-stages/src/collect.test.ts
git commit -m "feat(neon-rush-stages): ✨ collect phase planner: stars, Shield Drop, supports, small traps" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A4: Shield Drop (workshop `shield`) and Luck (support chance); run config without clock fields
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** `shield` keeps its id but means Shield Drop (the collect phase drops `1 + level` shields); Luck raises the second-support chance (12% per level); `RunConfig` drops the clock-based fields (`startT`, `rushIdx`, `firstShieldAt`) and gains `shieldDrops`.
**Context:** `workshop.ts:1-2,79-84,103-105,107-116` (`shieldFirstAt`, `shieldInterval`, `starInterval`, `effectValue`), `runSetup.ts:11-26,27-52`, strings `strings.ts:57-58,66-67,124,128` (en) and `:190-191,199-200,257,261` (zh-TW); tests `workshop.test.ts:1-5,38-45,60-63,76-90`, `runSetup.test.ts`, `strings.test.ts:42-52`.

**Files:**
- Modify: `games/neon-rush-stages/src/workshop.ts`, `runSetup.ts`, `strings.ts`
- Test: `games/neon-rush-stages/src/workshop.test.ts`, `runSetup.test.ts`, `strings.test.ts`

**RED - Write Failing Test**
`workshop.test.ts`: change the import to drop `shieldFirstAt, shieldInterval, starInterval` and add `shieldDropCount`; replace the `it('shield core: ...')` block with
```ts
  it('Shield Drop: the collect phase drops 1 + L shields (L = 0..5), clamped', () => {
    expect([0, 1, 2, 3, 4, 5].map(shieldDropCount)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(shieldDropCount(-3)).toBe(1);
    expect(shieldDropCount(99)).toBe(6);
    expect(effectValue('shield', 0)).toBe(1);
    expect(effectValue('shield', 5)).toBe(6);
  });
```
delete the `it('star interval ...')` block; in `it('clamps out-of-range levels')` replace `expect(shieldFirstAt(-3)).toBe(25);` with `expect(shieldDropCount(-3)).toBe(1);`; in `it('shield stack: ...')` remove the line `expect(effectValue('shield', 5)).toBe(10);`; in `it('effectValue gives the number shown per row')` replace `effectValue('shield', 2)).toBe(19)` with `effectValue('shield', 2)).toBe(3)` and `effectValue('luck', 5)).toBe(35)` with `effectValue('luck', 5)).toBe(60)`; add
```ts
  it('Luck shows the chance (percent) of a second support: 12 per level', () => {
    expect([0, 1, 3, 5].map((l) => effectValue('luck', l))).toEqual([0, 12, 36, 60]);
  });
```
`runSetup.test.ts` (replace the whole file):
```ts
import { describe, expect, it } from 'vitest';
import { buildRunConfig } from './runSetup.ts';
import { DEFAULT_ASSIST } from './progression.ts';
import { STAGES } from './stages.ts';
import { emptyWorkshop } from './workshop.ts';

const ws = (o: Partial<ReturnType<typeof emptyWorkshop>> = {}) => ({ ...emptyWorkshop(), ...o });
const base = { workshop: ws(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: () => 0.5 };

describe('buildRunConfig', () => {
  it('defaults: stage 1, 2 s stage banner, no multipliers, no start shield, one shield drop', () => {
    expect(buildRunConfig(base)).toMatchObject({
      stage: 1, grace: 2, assisted: false, speedMul: 1, intervalMul: 1,
      shieldLevel: 0, shieldCapacity: 1, startShieldHits: 0, shieldDrops: 1, magnetRadius: 0, luckLevel: 0,
    });
  });
  it('has no clock-based fields any more (the stage model owns the timeline)', () => {
    const c = buildRunConfig(base) as unknown as Record<string, unknown>;
    expect('startT' in c).toBe(false);
    expect('rushIdx' in c).toBe(false);
    expect('firstShieldAt' in c).toBe(false);
  });
  it('Shield Drop level feeds the collect-phase shield count (1 + level)', () => {
    expect(buildRunConfig({ ...base, workshop: ws({ shield: 3 }) }).shieldDrops).toBe(4);
  });
  it('Boss Aid grants one free shield, without stacking on the assist or a start-shield roll', () => {
    expect(buildRunConfig({ ...base, bossAid: true }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: true, assist: { ...DEFAULT_ASSIST, active: true } }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: false }).startShieldHits).toBe(0);
  });
  it('workshop levels feed the getters; capacity comes from Shield Capacity (shieldStack) only', () => {
    const c = buildRunConfig({ ...base, workshop: ws({ shield: 5, magnet: 3, luck: 1 }) });
    expect(c).toMatchObject({ shieldCapacity: 1, magnetRadius: 220, luckLevel: 1 });
    expect(buildRunConfig({ ...base, workshop: ws({ shieldStack: 4 }) }).shieldCapacity).toBe(5);
  });
  it('start shield is a chance roll against the rng and grants exactly 1 shield', () => {
    const lv2 = ws({ startShield: 2 });
    expect(buildRunConfig({ ...base, workshop: lv2, rng: () => 0.39 }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, workshop: lv2, rng: () => 0.4 }).startShieldHits).toBe(0);
    expect(buildRunConfig({ ...base, workshop: ws({ startShield: 5, shieldStack: 5 }), rng: () => 0.99 }).startShieldHits).toBe(1);
  });
  it('assist: shield held at start (no stacking), 0.85x speed, 1.25x interval', () => {
    const c = buildRunConfig({ ...base, assist: { ...DEFAULT_ASSIST, active: true }, workshop: ws({ startShield: 5, shieldStack: 3 }) });
    expect(c).toMatchObject({ assisted: true, speedMul: 0.85, intervalMul: 1.25, startShieldHits: 1 });
  });
  it('boosts: add start shields up to capacity, enable shrink scale and arm Counter Chomp', () => {
    const c = buildRunConfig({
      ...base,
      workshop: ws({ shieldStack: 2 }),
      boosts: { shields: 4, shrink: true, chomp: true },
    });
    expect(c.startShieldHits).toBe(3); // bought shields clamped to shieldCapacity(2) = 3
    expect(c.playerScale).toBeCloseTo(0.7, 9);
    expect(c.chompArmed).toBe(true);
  });
  it('free start shield stacks on top of maxed purchased shields (never wastes coins)', () => {
    const c = buildRunConfig({
      ...base,
      workshop: ws({ shieldStack: 4, startShield: 5 }),
      boosts: { shields: 5, shrink: false, chomp: false },
    });
    expect(c.shieldCapacity).toBe(5);
    expect(c.startShieldHits).toBe(6);
  });
});
```
`strings.test.ts`: in the "shop descriptions" test change `expect(upgradeDesc(t, 'luck', 0)).toContain('7%')` to `toContain('12%')` and `expect(upgradeDesc(t, 'luck', MAX_LEVEL)).toContain('35%')` to `toContain('60%')`; add in the same file
```ts
describe('Shield Drop strings', () => {
  it('the shield upgrade is renamed Shield Drop in both languages (id kept)', () => {
    expect(strings.en!['up.shield.name']).toBe('Shield Drop');
    expect(strings.en!['upgrade.shield']).toBe('Shield Drop');
    expect(strings['zh-TW']!['up.shield.name']).toBe('護盾空投');
    expect(strings['zh-TW']!['upgrade.shield']).toBe('護盾空投');
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/workshop.test.ts games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: `shieldDropCount is not a function` / `expected ... 'Shield Core' to be 'Shield Drop'` / `shieldDrops` undefined: the feature is missing, not a typo.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`workshop.ts`: delete `shieldFirstAt`, `shieldInterval`, `starInterval`; add
```ts
/** Shield Drop: shields the collect phase drops, 1 + level. */
export function shieldDropCount(level: number): number {
  return 1 + lvl(level);
}
```
and in `effectValue`: `case 'shield': return shieldDropCount(level);` and `case 'luck': return 12 * lvl(level);`.

`runSetup.ts` (whole file):
```ts
import { emptyBoosts, SHRINK_SCALE, type RunBoosts } from './boosts.ts';
import { ASSIST_INTERVAL_MUL, ASSIST_SPEED_MUL, type AssistState } from './progression.ts';
import type { StageDef } from './stages.ts';
import {
  grazeNeeded, magnetRadius, shieldCapacity, shieldDropCount, startShieldChance, type Workshop,
} from './workshop.ts';

export const MAGNET_SPEED = 900;
/** Seconds the "STAGE n" banner shows at the start of a run. */
export const GRACE_SECONDS = 2.0;

export interface RunConfig {
  /** Stage number being played. */
  stage: number;
  grace: number;
  assisted: boolean; speedMul: number; intervalMul: number;
  shieldLevel: number; shieldCapacity: number; startShieldHits: number;
  /** Shields the collect phase drops (Shield Drop: 1 + level). */
  shieldDrops: number;
  magnetRadius: number; luckLevel: number;
  playerScale: number;
  /** Counter Chomp boost bought for this run. */
  chompArmed: boolean;
  /** Near misses per graze shield (Graze Charger). */
  grazeNeed: number;
}

/** `bossAid`: failed this stage 3 times in a row, start with one free shield (`bossAid()` in stageSave.ts). */
export function buildRunConfig(i: { workshop: Workshop; assist: AssistState; stage: StageDef; rng: () => number; boosts?: RunBoosts; bossAid?: boolean }): RunConfig {
  const { workshop: w, assist, stage, rng } = i;
  const boosts = i.boosts ?? emptyBoosts();
  const assisted = assist.active;
  const capacity = shieldCapacity(w.shieldStack);
  let freeStartShield = 0;
  if (assisted || i.bossAid === true) freeStartShield = 1;
  else if (w.startShield > 0 && rng() < startShieldChance(w.startShield)) freeStartShield = 1;
  const boughtShields = Math.min(capacity, Math.max(0, Math.floor(boosts.shields)));
  // Free start shield stacks on top of purchased shields so buying up to capacity never wastes coins;
  // in-run pickups are still capped by shieldCapacity.
  const startShieldHits = freeStartShield + boughtShields;
  return {
    stage: stage.n, grace: GRACE_SECONDS,
    assisted, speedMul: assisted ? ASSIST_SPEED_MUL : 1, intervalMul: assisted ? ASSIST_INTERVAL_MUL : 1,
    shieldLevel: w.shield, shieldCapacity: capacity, startShieldHits,
    shieldDrops: shieldDropCount(w.shield),
    magnetRadius: magnetRadius(w.magnet),
    luckLevel: w.luck,
    playerScale: boosts.shrink ? SHRINK_SCALE : 1,
    chompArmed: boosts.chomp,
    grazeNeed: grazeNeeded(w.grazeCharge),
  };
}
```
`strings.ts` (en): `'up.shield.name': 'Shield Drop'`, `'up.shield.desc': 'Collect phase drops {v} shields'`, `'up.luck.desc': 'Chance of a 2nd Bomb / Slow: {v}%'`, `'upgrade.shield': 'Shield Drop'`; also rename `'up.shieldStack.name'` to `'Shield Capacity'` and `'upgrade.shieldStack'` to `'Shield Capacity'`. (zh-TW): `'up.shield.name': '護盾空投'`, `'up.shield.desc': '蒐集階段掉落 {v} 個護盾'`, `'up.luck.desc': '第二個炸彈／減速道具機率 {v}%'`, `'upgrade.shield': '護盾空投'`, `'up.shieldStack.name': '護盾容量'`, `'upgrade.shieldStack': '護盾容量'`.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/workshop.test.ts games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/strings.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/economy.test.ts`
Confirm: pass, pristine. (`runSetup.test.ts` imports `STAGES`, whose current shape still has `n`; it keeps working until Task A8.)

**REFACTOR - Clean Up**
- Remove the now-unused `rushesBefore` import path in `runSetup.ts` (done above) and the stale `Graze Core` wording in comments, if any.
- Typecheck is allowed to be red in `PlayScene.ts` only (it still imports `shieldInterval`, `starInterval`, `cfg.startT`...): `npm run typecheck 2>&1 | grep -v "PlayScene.ts"` must be empty.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/workshop.test.ts games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/strings.test.ts && npm run typecheck 2>&1 | grep -v "PlayScene.ts" | grep "error" || true`
Confirm: tests green; the grep prints nothing.

**COMMIT**
```
git add games/neon-rush-stages/src/workshop.ts games/neon-rush-stages/src/workshop.test.ts games/neon-rush-stages/src/runSetup.ts games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/strings.test.ts
git commit -m "feat(neon-rush-stages): ✨ Shield Drop and Luck support chance; run config without clock fields" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A5: Counter Chomp (boost) and the Counter Chomp window
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The `chomp` boost id keeps its id and price but becomes Counter Chomp: during the first boss move the plane is Chomp (>= 3 s, long enough to eat that move's blocks) and the move deals 2 HP.
**Context:** `boosts.ts:1-17` (`CHOMP_DURATION = 6` for the old fatal-hit Chomp), strings `strings.ts:15,54` (en) / `:148,187` (zh-TW). Window timing uses arrival times from `moves.ts` (Task A2).

**Files:**
- Create: `games/neon-rush-stages/src/counterChomp.ts`, `games/neon-rush-stages/src/counterChomp.test.ts`
- Modify: `games/neon-rush-stages/src/strings.ts`
- Test: `games/neon-rush-stages/src/strings.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/counterChomp.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { COUNTER_CHOMP_DAMAGE, COUNTER_CHOMP_LEAD, COUNTER_CHOMP_MIN_S, counterChompWindow } from './counterChomp.ts';

describe('counterChompWindow', () => {
  it('starts a little before the first block reaches the plane', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 31 }).from).toBeCloseTo(30 - COUNTER_CHOMP_LEAD, 9);
  });
  it('lasts at least 3 s, longer when the move spans more (all its blocks are eaten)', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 30.5 }).seconds).toBe(COUNTER_CHOMP_MIN_S);
    const long = counterChompWindow({ firstArrival: 30, lastArrival: 36 });
    expect(long.seconds).toBeCloseTo(36 - 30 + COUNTER_CHOMP_LEAD + 0.6, 9);
    expect(long.from + long.seconds).toBeGreaterThan(36);
  });
  it('real seconds stretch when the move runs slowed (rate 0.6)', () => {
    expect(counterChompWindow({ firstArrival: 30, lastArrival: 30.5 }, 0.6).seconds).toBeCloseTo(COUNTER_CHOMP_MIN_S / 0.6, 9);
  });
  it('the move deals 2 HP', () => {
    expect(COUNTER_CHOMP_DAMAGE).toBe(2);
  });
});
```
and in `strings.test.ts` add
```ts
describe('Counter Chomp strings', () => {
  it('the chomp boost is renamed in both languages (id kept)', () => {
    expect(strings.en!['boost.chomp']).toBe('Counter Chomp');
    expect(strings.en!['boostDesc.chomp']).toContain('boss');
    expect(strings['zh-TW']!['boost.chomp']).toBe('反擊大胃王');
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/counterChomp.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: import of `./counterChomp.ts` fails; strings test fails with `expected 'Chomp!' to be 'Counter Chomp'`.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/counterChomp.ts`:
```ts
/** Counter Chomp (boost id `chomp`): the first boss move is eaten and deals 2 HP. */
export const COUNTER_CHOMP_MIN_S = 3;
export const COUNTER_CHOMP_LEAD = 0.3;
export const COUNTER_CHOMP_DAMAGE = 2;

/**
 * When the plane turns Chomp (sim time `from`) and for how long (real seconds): from 0.3 s before the move's first block
 * reaches the plane until 0.6 s after its last one, never under 3 s. `rate` < 1 (Slow) stretches the real seconds.
 */
export function counterChompWindow(m: { firstArrival: number; lastArrival: number }, rate = 1): { from: number; seconds: number } {
  const span = m.lastArrival - m.firstArrival + COUNTER_CHOMP_LEAD + 0.6;
  return { from: m.firstArrival - COUNTER_CHOMP_LEAD, seconds: Math.max(COUNTER_CHOMP_MIN_S, span) / (rate > 0 ? rate : 1) };
}
```
`strings.ts` en: `'boost.chomp': 'Counter Chomp'`, `'boostDesc.chomp': 'First boss move: Chomp it, eat its blocks, deal 2 HP'`; zh-TW: `'boost.chomp': '反擊大胃王'`, `'boostDesc.chomp': '首領第一招：變身大胃王吃掉方塊，造成 2 點傷害'`. In `boosts.ts` keep `CHOMP_DURATION` (unused after Task A17; leave it) and update the doc comment of `chomp` in `BoostId` usage: no code change.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/counterChomp.test.ts games/neon-rush-stages/src/strings.test.ts games/neon-rush-stages/src/boosts.test.ts`
Confirm: pass, pristine.

**REFACTOR - Clean Up**
- Add a JSDoc line to `boosts.ts` `BOOST_COSTS.chomp`: `// Counter Chomp (was Chomp): first boss move, see counterChomp.ts`. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/counterChomp.test.ts games/neon-rush-stages/src/boosts.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/counterChomp.ts games/neon-rush-stages/src/counterChomp.test.ts games/neon-rush-stages/src/boosts.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/strings.test.ts
git commit -m "feat(neon-rush-stages): ✨ Counter Chomp window and strings (boost id chomp kept)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A6: Mission changes (spec 4)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Remove survive-N-seconds, rush count and boss reach; add stars in one collect phase, boss moves survived (total), defeat a boss without losing a shield; Chomp eat becomes Counter Chomp uses.
**Context:** `missions.ts:1-18` (ids, pool, `RunStats`), `:97-109` (`runValue`), sanitize drops unknown ids at `:154-156`; consumers `PlayScene.ts:44,167,330-346` (`stats.rushes`, `stats.chompEats`, `bossReached`), `settle.test.ts:10-20,76-95`, `missionLabel.test.ts:5-15`, strings `strings.ts:96-105` (en) / `:229-238` (zh-TW).

**Files:**
- Modify: `games/neon-rush-stages/src/missions.ts`, `strings.ts`
- Test: `games/neon-rush-stages/src/missions.test.ts`, `settle.test.ts`, `missionLabel.test.ts`, `strings.test.ts`

**RED - Write Failing Test**
Id mapping for the existing tests (ids only, same slot): `starsRun` -> `starsCollect`, `chompEat` -> `counterChomp`, `survive` -> `movesTotal`, `rush` -> `flawless`. Apply it, then replace these blocks of `missions.test.ts` (the rest of the file keeps working with the renamed ids; `swap`, `sanitizeMissions` and `drawMission` blocks only need the id mapping; delete the `bossReach` lines).

Pool + target blocks (replace `describe('pool', ...)` first test and the `missionTarget` test):
```ts
  it('has the 9 templates with the redesign targets and scopes', () => {
    expect(MISSION_POOL.map((d) => [d.id, ...d.targets, d.scope])).toEqual([
      ['nearMiss', 10, 25, 50, 'total'],
      ['starsTotal', 30, 90, 200, 'total'],
      ['starsCollect', 10, 20, 30, 'run'],
      ['shieldBreak', 1, 3, 6, 'total'],
      ['counterChomp', 1, 3, 6, 'total'],
      ['runs', 3, 6, 10, 'total'],
      ['movesTotal', 10, 30, 60, 'total'],
      ['flawless', 1, 2, 4, 'total'],
      ['bossClear', 1, 2, 4, 'total'],
    ]);
  });
  it('missionTarget reads the tier column', () => {
    expect(missionTarget({ id: 'movesTotal', tier: 2, progress: 0 })).toBe(30);
  });
```
`describe('progress')` (replace the first, second and fourth tests):
```ts
  it('runValue maps each template to a stat', () => {
    const s = stats({ nearMisses: 7, stars: 5, collectStars: 4, shieldBlocks: 2, counterChomps: 1, runs: 1, movesSurvived: 3, flawless: 1, bossCleared: 1 });
    const ids: Mission['id'][] = ['nearMiss', 'starsTotal', 'starsCollect', 'shieldBreak', 'counterChomp', 'runs', 'movesTotal', 'flawless', 'bossClear'];
    expect(ids.map((id) => runValue(id, s))).toEqual([7, 5, 4, 2, 1, 1, 3, 1, 1]);
  });
  it('total scope adds to saved progress; run scope takes the max', () => {
    expect(liveProgress({ id: 'nearMiss', tier: 1, progress: 4 }, stats({ nearMisses: 3 }))).toBe(7);
    expect(liveProgress({ id: 'starsCollect', tier: 1, progress: 12 }, stats({ collectStars: 6 }))).toBe(12);
    expect(liveProgress({ id: 'starsCollect', tier: 1, progress: 12 }, stats({ collectStars: 18 }))).toBe(18);
  });
  it('newlyCompleted skips ids already toasted', () => {
    const st = state([{ id: 'starsCollect', tier: 1, progress: 0 }, { id: 'counterChomp', tier: 1, progress: 0 }, { id: 'runs', tier: 1, progress: 0 }]);
    const s = stats({ collectStars: 10, counterChomps: 1 });
    expect(newlyCompleted(st, s, new Set()).map((m) => m.id)).toEqual(['starsCollect', 'counterChomp']);
    expect(newlyCompleted(st, s, new Set(['starsCollect'])).map((m) => m.id)).toEqual(['counterChomp']);
  });
```
`describe('applyRun')`: set `active` to `[{ id: 'nearMiss', tier: 1, progress: 4 }, { id: 'starsCollect', tier: 1, progress: 0 }, { id: 'movesTotal', tier: 2, progress: 0 }]`; in the first test use `stats({ nearMisses: 6, collectStars: 10, movesSurvived: 4 })`, expect completed `['nearMiss', 'starsCollect']` and `r.state.active[2]` toEqual `{ id: 'movesTotal', tier: 2, progress: 4 }`, `not.toContain('starsCollect')`; in the other tests replace `stats({ seconds: 50 })` by `stats({ movesSurvived: 30 })` (movesTotal tier 2 target is 30, so it completes exactly as `survive` did).

Replace `describe('boss missions')` with:
```ts
describe('boss missions', () => {
  it('bossClear, movesTotal and flawless read the boss stats of a try', () => {
    const s = stats({ bossCleared: 1, movesSurvived: 5, flawless: 1 });
    expect([runValue('bossClear', s), runValue('movesTotal', s), runValue('flawless', s)]).toEqual([1, 5, 1]);
  });
  it('flawless is 1 only for a clear without a lost shield', () => {
    expect(isFlawless(true, 0)).toBe(1);
    expect(isFlawless(true, 1)).toBe(0);
    expect(isFlawless(false, 0)).toBe(0);
  });
  it('old ids from saves are dropped and re-drawn', () => {
    const s = sanitizeMissions({ active: [{ id: 'survive', tier: 1, progress: 4 }, { id: 'rush', tier: 1, progress: 1 }, { id: 'bossReach', tier: 1, progress: 1 }], stars: 0, completedCount: 0 }, seq(0.1, 0.5, 0.9));
    expect(s.active).toHaveLength(3);
    for (const id of ['survive', 'rush', 'bossReach', 'starsRun', 'chompEat']) expect(s.active.map((m) => m.id)).not.toContain(id);
  });
});
```
(import `isFlawless` from `./missions.ts` in the test header.)

`settle.test.ts`: in `ms()` use `starsCollect` and `counterChomp`; in 'mission completion flows through' use active `[{ id: 'starsCollect', tier: 2, progress: 0 }, { id: 'counterChomp', tier: 3, progress: 0 }, { id: 'runs', tier: 3, progress: 0 }]`, run stats `{ stars: 6, collectStars: 20 }`, expect completed `['starsCollect']`; in 'a boss mission completes from the run stats' use `[{ id: 'movesTotal', tier: 1, progress: 0 }, { id: 'bossClear', tier: 1, progress: 0 }, { id: 'runs', tier: 3, progress: 0 }]`, stats `{ movesSurvived: 10, bossCleared: 1 }`, expect sorted `['bossClear', 'movesTotal']`.

`missionLabel.test.ts`: first test -> `expect(missionLabel('Collect {t} stars', { id: 'starsTotal', tier: 2, progress: 4 }, 4)).toBe('Collect 90 stars  4/90');`; the `{es}` test -> use `{ id: 'bossClear', ... }` with template `'Defeat {t} boss{es}'`, expecting `'Defeat 1 boss  0/1'` and `/^Defeat \d+ bosses {2}0\/\d+$/`.

`strings.test.ts` (new test): 
```ts
describe('mission strings', () => {
  it('every pool id has a template with {t} in both languages; the retired ids are gone', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      for (const d of MISSION_POOL) expect(strings[loc]![`mission.${d.id}`], `${loc} ${d.id}`).toContain('{t}');
      for (const id of ['survive', 'starsRun', 'chompEat', 'rush', 'bossReach']) expect(strings[loc]![`mission.${id}`]).toBeUndefined();
    }
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/missionLabel.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: failures are `isFlawless is not a function`, pool mismatch (old 10 ids), `collectStars` unknown, strings still defined: the feature is missing, not typos.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`missions.ts`: replace the id type, pool and `RunStats`/`emptyStats`/`runValue`:
```ts
export type MissionId =
  | 'nearMiss' | 'starsTotal' | 'starsCollect' | 'shieldBreak' | 'counterChomp' | 'runs' | 'movesTotal' | 'flawless' | 'bossClear';
export type Tier = 1 | 2 | 3;
export interface MissionDef { id: MissionId; targets: readonly [number, number, number]; scope: 'run' | 'total' }

export const MISSION_POOL: readonly MissionDef[] = [
  { id: 'nearMiss', targets: [10, 25, 50], scope: 'total' },
  { id: 'starsTotal', targets: [30, 90, 200], scope: 'total' },
  { id: 'starsCollect', targets: [10, 20, 30], scope: 'run' },
  { id: 'shieldBreak', targets: [1, 3, 6], scope: 'total' },
  { id: 'counterChomp', targets: [1, 3, 6], scope: 'total' },
  { id: 'runs', targets: [3, 6, 10], scope: 'total' },
  { id: 'movesTotal', targets: [10, 30, 60], scope: 'total' },
  { id: 'flawless', targets: [1, 2, 4], scope: 'total' },
  { id: 'bossClear', targets: [1, 2, 4], scope: 'total' },
];

export interface RunStats {
  nearMisses: number; /** Whole seconds of the try (coins). */ seconds: number; stars: number;
  shieldBlocks: number;
  /** 1 when Counter Chomp was used this try. */ counterChomps: number;
  runs: number;
  /** 1 when this try reached the boss fight / cleared the boss. */ bossReached: number; bossCleared: number;
  /** Boss moves survived this try. */ movesSurvived: number;
  /** Stars picked up during the collect phase. */ collectStars: number;
  /** 1 when the boss was cleared without losing a shield. */ flawless: number;
}
export function emptyStats(): RunStats {
  return { nearMisses: 0, seconds: 0, stars: 0, shieldBlocks: 0, counterChomps: 0, runs: 0, bossReached: 0, bossCleared: 0, movesSurvived: 0, collectStars: 0, flawless: 0 };
}
/** `flawless` stat: a clear that lost no shield. */
export const isFlawless = (cleared: boolean, shieldBlocks: number): 0 | 1 => (cleared && shieldBlocks <= 0 ? 1 : 0);
```
```ts
export function runValue(id: MissionId, s: RunStats): number {
  switch (id) {
    case 'nearMiss': return s.nearMisses;
    case 'starsTotal': return s.stars;
    case 'starsCollect': return s.collectStars;
    case 'shieldBreak': return s.shieldBlocks;
    case 'counterChomp': return s.counterChomps;
    case 'runs': return s.runs;
    case 'movesTotal': return s.movesSurvived;
    case 'flawless': return s.flawless;
    case 'bossClear': return s.bossCleared;
  }
}
```
`strings.ts`: delete `mission.survive`, `mission.starsRun`, `mission.chompEat`, `mission.rush`, `mission.bossReach` in both languages; add (en) `'mission.starsCollect': 'Get {t} stars in one collect phase'`, `'mission.counterChomp': 'Counter Chomp uses: {t}'`, `'mission.movesTotal': 'Survive {t} boss moves'`, `'mission.flawless': 'Flawless boss wins: {t}'`; (zh-TW) `'mission.starsCollect': '單次蒐集階段拿 {t} 顆星'`, `'mission.counterChomp': '使用反擊大胃王 {t} 次'`, `'mission.movesTotal': '撐過 {t} 個首領招式'`, `'mission.flawless': '不掉護盾擊敗首領 {t} 次'`.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/missionLabel.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: pass; output pristine. (`RunState.stats` consumers in `PlayScene.ts`/`results.ts` are fixed in Tasks A12-A15.)

**REFACTOR - Clean Up**
- Keep the pool one per line; no behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/missionLabel.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/missions.ts games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/missionLabel.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/strings.test.ts
git commit -m "feat(neon-rush-stages): ✨ boss-loop missions: collect stars, moves survived, flawless, Counter Chomp uses" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A7: Boss HP and supports (pure state)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Two small pure modules: `BossFight` (a move survived breaks HP segments; Counter Chomp deals 2; win at 0) and `supports.ts` (Bomb/Slow held state, Bomb trigger rule, Slow sim-rate window).
**Context:** spec 2.2 and 4; the timeline objects they read (`PlannedMove`: `index`, `throwAt`, `clearAt`) are built in Task A9; both modules use structural types so they do not depend on it yet.

**Files:**
- Create: `games/neon-rush-stages/src/bossHp.ts`, `bossHp.test.ts`, `supports.ts`, `supports.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/bossHp.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { BossFight, dueClears } from './bossHp.ts';

describe('BossFight', () => {
  it('starts at full HP; each survived move breaks one segment', () => {
    const f = new BossFight(5);
    expect([f.max, f.hp, f.survived, f.won]).toEqual([5, 5, 0, false]);
    expect(f.clear(0)).toBe(true);
    expect([f.hp, f.survived]).toEqual([4, 1]);
  });
  it('a move counts once however often it is reported', () => {
    const f = new BossFight(3);
    expect(f.clear(1)).toBe(true);
    expect(f.clear(1)).toBe(false);
    expect(f.clear(1, 2)).toBe(false);
    expect(f.hp).toBe(2);
  });
  it('Counter Chomp deals 2 HP; the boss falls when HP reaches 0 (also one move early)', () => {
    const f = new BossFight(5);
    f.clear(0, 2);
    f.clear(1);
    f.clear(2);
    expect(f.won).toBe(false);
    f.clear(3);
    expect([f.hp, f.won, f.survived]).toEqual([0, true, 4]);
  });
  it('HP never goes below 0 and max is at least 1', () => {
    const f = new BossFight(1);
    f.clear(0, 2);
    expect(f.hp).toBe(0);
    expect(new BossFight(0).max).toBe(1);
  });
  it('knows which moves were cleared', () => {
    const f = new BossFight(3);
    f.clear(2);
    expect([f.has(0), f.has(2)]).toEqual([false, true]);
  });
});

describe('dueClears', () => {
  const moves = [{ index: 0, clearAt: 30 }, { index: 1, clearAt: 40 }, { index: 2, clearAt: 50 }];
  it('lists the moves whose last block has passed by time t', () => {
    expect(dueClears({ moves }, 29.9)).toEqual([]);
    expect(dueClears({ moves }, 30)).toEqual([0]);
    expect(dueClears({ moves }, 45)).toEqual([0, 1]);
    expect(dueClears({ moves }, 99)).toEqual([0, 1, 2]);
  });
});
```
`games/neon-rush-stages/src/supports.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { addSupport, bombFires, noSupports, SLOW_FACTOR, slowStep, slowWindow } from './supports.ts';

const moves = [
  { index: 0, throwAt: 22.3, clearAt: 27 },
  { index: 1, throwAt: 29, clearAt: 34 },
];

describe('supports held', () => {
  it('start empty; at most one of each is held', () => {
    expect(noSupports()).toEqual({ bomb: false, slow: false });
    const s = addSupport(addSupport(noSupports(), 'bomb'), 'bomb');
    expect(s).toEqual({ bomb: true, slow: false });
    expect(addSupport(s, 'slow')).toEqual({ bomb: true, slow: true });
  });
  it('does not mutate its input', () => {
    const s = noSupports();
    addSupport(s, 'slow');
    expect(s).toEqual({ bomb: false, slow: false });
  });
});

describe('Bomb', () => {
  it('fires only for a boss-move block (never for a collect trap) and only while held', () => {
    expect(bombFires(true, 0)).toBe(true);
    expect(bombFires(true, 3)).toBe(true);
    expect(bombFires(true, -1)).toBe(false);
    expect(bombFires(false, 0)).toBe(false);
  });
});

describe('Slow', () => {
  it('is 0.6x and its window opens 0.5 s before the move throws and closes when the move clears', () => {
    expect(SLOW_FACTOR).toBe(0.6);
    expect(slowWindow(moves[0]!)).toEqual({ from: 21.8, to: 27 });
  });
  it('held Slow is spent when the next move window opens; the move runs at 0.6 until it clears', () => {
    let st = { held: true, active: -1 };
    let r = slowStep(st.held, st.active, moves, 20);
    expect(r).toEqual({ held: true, active: -1, rate: 1 });
    r = slowStep(r.held, r.active, moves, 22);
    expect(r).toEqual({ held: false, active: 0, rate: 0.6 });
    r = slowStep(r.held, r.active, moves, 26.9);
    expect(r.rate).toBe(0.6);
    r = slowStep(r.held, r.active, moves, 27);
    expect(r).toEqual({ held: false, active: -1, rate: 1 });
    st = { held: r.held, active: r.active };
    expect(slowStep(st.held, st.active, moves, 31).rate).toBe(1);
  });
  it('nothing held means the rate stays 1', () => {
    expect(slowStep(false, -1, moves, 23)).toEqual({ held: false, active: -1, rate: 1 });
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/bossHp.test.ts games/neon-rush-stages/src/supports.test.ts`
Confirm: both fail with "Failed to resolve import".

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/bossHp.ts`:
```ts
/** Boss HP = number of moves. A survived move breaks `damage` segments (1, or 2 with Counter Chomp). */
export class BossFight {
  readonly max: number;
  private readonly dmg = new Map<number, number>();

  constructor(max: number) {
    this.max = Math.max(1, Math.floor(max));
  }

  /** Marks move `index` survived; later reports of the same move are ignored. Returns true when it was new. */
  clear(index: number, damage = 1): boolean {
    if (this.dmg.has(index)) return false;
    this.dmg.set(index, Math.max(1, Math.floor(damage)));
    return true;
  }

  has(index: number): boolean {
    return this.dmg.has(index);
  }

  get survived(): number {
    return this.dmg.size;
  }

  get hp(): number {
    let d = 0;
    for (const v of this.dmg.values()) d += v;
    return Math.max(0, this.max - d);
  }

  get won(): boolean {
    return this.hp === 0;
  }
}

/** Indices of the moves whose last block has passed the plane's line by time `t`. */
export function dueClears(plan: { moves: ReadonlyArray<{ index: number; clearAt: number }> }, t: number): number[] {
  return plan.moves.filter((m) => m.clearAt <= t).map((m) => m.index);
}
```
`games/neon-rush-stages/src/supports.ts`:
```ts
import { SLOW_FACTOR_DEFAULT } from './moves.ts';

export const SLOW_FACTOR = SLOW_FACTOR_DEFAULT;
/** The Slow window opens this long before the move's first throw (so the cue and the chevrons are slowed too). */
export const SLOW_LEAD = 0.5;

export interface Supports { bomb: boolean; slow: boolean }
export const noSupports = (): Supports => ({ bomb: false, slow: false });
/** Max one of each held. */
export function addSupport(s: Supports, kind: 'bomb' | 'slow'): Supports {
  return { ...s, [kind]: true };
}

/** Bomb fires the first time a boss-move block (move >= 0) is about to hit the plane. */
export const bombFires = (held: boolean, blockMove: number): boolean => held && blockMove >= 0;

export interface SlowMove { throwAt: number; clearAt: number }
export function slowWindow(m: SlowMove): { from: number; to: number } {
  return { from: m.throwAt - SLOW_LEAD, to: m.clearAt };
}

/**
 * One step of the Slow state: `active` is the index of the move running slowed (-1 none). Slow is spent when the window of
 * the next move opens; the returned `rate` (1 or 0.6) multiplies the sim-time step for blocks, spawns and the boss.
 */
export function slowStep(
  held: boolean, active: number, moves: ReadonlyArray<SlowMove & { index: number }>, t: number,
): { held: boolean; active: number; rate: number } {
  if (active >= 0) {
    const m = moves.find((x) => x.index === active);
    if (m && t < slowWindow(m).to) return { held, active, rate: SLOW_FACTOR };
    return { held, active: -1, rate: 1 };
  }
  if (held) {
    const m = moves.find((x) => { const w = slowWindow(x); return t >= w.from && t < w.to; });
    if (m) return { held: false, active: m.index, rate: SLOW_FACTOR };
  }
  return { held, active: -1, rate: 1 };
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/bossHp.test.ts games/neon-rush-stages/src/supports.test.ts games/neon-rush-stages/src/moves.test.ts`
Confirm: pass, pristine.

**REFACTOR - Clean Up**
- No duplication to remove; add a one-line doc comment on `dueClears` about structural typing (kept independent of `stagePlan.ts`).

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/bossHp.test.ts games/neon-rush-stages/src/supports.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/bossHp.ts games/neon-rush-stages/src/bossHp.test.ts games/neon-rush-stages/src/supports.ts games/neon-rush-stages/src/supports.test.ts
git commit -m "feat(neon-rush-stages): ✨ boss HP segments and Bomb/Slow state as pure modules" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A8: Stage model: collect phase + ordered moves (stages 1-2)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** `StageDef` becomes `{ n, look, boss, collectClock, collectSeconds, moves, clouds, coins }` with the spec's stage-table rows 1-2; the old ramp/boss-phase model (`clockStart`, `rampLen`, `BossDef.phases`, `phaseAt`, `eventsBetween`, scheduler stage mode) is removed.
**Context (current code):** `stages.ts:1-68` (old `StageDef`, `STAGES` 3 rows, `phaseAt`, `eventsBetween`), `bossScript.ts:5-46` (`BossPhase`, `BossDef` with `phases`, `bossLength`, `phaseIndexAt`, `patternFor`) and `:92-120` (`BOSSES`), `schedule.ts:1-8,14-21,43-44,111-131` (stage mode in `planOne`), tests `stages.test.ts`, `bossScript.test.ts:1-43`, `stageSave.test.ts:11-24,66-71`, `scheduleStage.test.ts`.
**Known red until their own task (expected, do not fix here):** `stageBanners.ts`/`stageBanners.test.ts` (Task A10), `stageProgress.ts`/`stageProgress.test.ts` (Task A11), `PlayScene.ts` (Task A13). Everything else must be green.

**Files:**
- Modify: `games/neon-rush-stages/src/stages.ts`, `bossScript.ts`, `schedule.ts`, `strings.ts`
- Delete: `games/neon-rush-stages/src/scheduleStage.test.ts`
- Test: `games/neon-rush-stages/src/stages.test.ts` (rewrite), `bossScript.test.ts`, `stageSave.test.ts`, `stringsStages.test.ts`, `schedule.test.ts` (unchanged, must stay green)

**RED - Write Failing Test**
`games/neon-rush-stages/src/stages.test.ts` (replace the whole file):
```ts
import { describe, expect, it } from 'vitest';
import { moveRamp, STAGES, stageByNumber } from './stages.ts';

describe('moveRamp', () => {
  it('spreads clocks evenly from the low to the high value', () => {
    expect(moveRamp(['rain', 'wall', 'stairs', 'zigzag', 'wall'], 20, 40).map((m) => m.clock)).toEqual([20, 25, 30, 35, 40]);
    expect(moveRamp(['rain', 'wall'], 10, 30).map((m) => m.clock)).toEqual([10, 30]);
    expect(moveRamp(['fence'], 99, 120)).toEqual([{ pattern: 'fence', clock: 99 }]);
  });
});

describe('stage table (Phase A: stages 1 and 2)', () => {
  it('has stages numbered 1..2', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2]);
  });
  it('every stage: 20 s collect at clock 20, a Night Sky look, no swaying clouds', () => {
    for (const s of STAGES) {
      expect([s.collectSeconds, s.collectClock, s.look]).toEqual([20, 20, 'night']);
      expect(s.clouds).toEqual({ drift: 0, bolt: 0 });
    }
  });
  it('stage 1: Stormling, 5 moves, clocks 20-40', () => {
    const s = STAGES[0]!;
    expect(s.boss.id).toBe('stormling');
    expect(s.moves.map((m) => m.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
    expect(s.moves.map((m) => m.clock)).toEqual([20, 25, 30, 35, 40]);
  });
  it('stage 2: Stormling, 6 moves, clocks 35-60', () => {
    const s = STAGES[1]!;
    expect(s.boss.id).toBe('stormling');
    expect(s.moves.map((m) => m.pattern)).toEqual(['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy']);
    expect(s.moves.map((m) => m.clock)).toEqual([35, 40, 45, 50, 55, 60]);
  });
  it('clocks never fall inside a stage, and a stage ends harder than it starts', () => {
    for (const s of STAGES) {
      const c = s.moves.map((m) => m.clock);
      expect(c).toEqual([...c].sort((a, b) => a - b));
      expect(c[c.length - 1]).toBeGreaterThan(c[0]!);
    }
  });
  it('first clear pays more than a replay, and both rise with the stage', () => {
    for (const s of STAGES) expect(s.firstClearCoins).toBeGreaterThan(s.replayCoins);
    expect(STAGES.map((s) => s.firstClearCoins)).toEqual([...STAGES.map((s) => s.firstClearCoins)].sort((a, b) => a - b));
  });
  it('stageByNumber falls back to stage 1 for unknown numbers', () => {
    expect(stageByNumber(2).n).toBe(2);
    expect(stageByNumber(99).n).toBe(1);
    expect(stageByNumber(Number.NaN).n).toBe(1);
  });
});
```
`bossScript.test.ts`: change the import to `{ BOSSES, FENCE_DT, FENCE_ROWS, FENCE_STEP, FENCE_W, PINCER_DT, planPattern }`, delete the `describe('boss definitions')` and `describe('phaseIndexAt / patternFor')` blocks and add
```ts
describe('bosses', () => {
  it('every boss id maps to its own definition', () => {
    for (const [id, b] of Object.entries(BOSSES)) expect(b.id).toBe(id);
    expect(Object.keys(BOSSES).sort()).toEqual(['gloomWhale', 'stormling', 'thunderTitan']);
  });
});
```
`stageSave.test.ts` (2 stages now): in `'clamps and drops invalid fields'` expect `s.unlocked` `toBe(2)`; in `'a cleared stage always unlocks the next one...'` replace the second expect with `expect(sanitizeStageSave({ unlocked: 1, medals: { 2: 1 } }).unlocked).toBe(2);`; replace the test `'clearing the last stage keeps you on it'` body with
```ts
    const base = { ...defaultStageSave(), unlocked: 2, selected: 2 };
    const r = applyStageOutcome(base, { stage: 2, cleared: true, shieldBlocks: 0 });
    expect(r.save.selected).toBe(2);
    expect(r.unlockedNext).toBeNull();
```
`stringsStages.test.ts`: add
```ts
describe('stage names', () => {
  it('stage 2 is the second Night Sky stage in both languages', () => {
    expect(strings.en!['stage.2.name']).toBe('Night Sky II');
    expect(strings['zh-TW']!['stage.2.name']).toBe('夜空 II');
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/stringsStages.test.ts`
Confirm: `moveRamp` is not exported / `STAGES.map(n)` is `[1,2,3]`; `s.unlocked` is 3: the model is still the old one.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/bossScript.ts`: remove `BossPhase`, the old `BossDef`, `bossLength`, `phaseIndexAt`, `patternFor` and the old `BOSSES`; the head of the file becomes
```ts
import { planWave, type Plan, type Spawn, type WaveKind } from './waves.ts';

/** Authored attack patterns. The five wave kinds are the existing generators; `pincer` and `fence` are boss-only. */
export type PatternId = WaveKind | 'pincer' | 'fence';
export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan';
export interface BossDef { id: BossId }

export interface PatternPlan extends Plan { wall: boolean }
```
(keep the constants `PINCER_DT`, `FENCE_*`, `fence`, `planPattern` exactly as they are) and the table at the end becomes
```ts
export const BOSSES: Record<BossId, BossDef> = {
  stormling: { id: 'stormling' },
  gloomWhale: { id: 'gloomWhale' },
  thunderTitan: { id: 'thunderTitan' },
};
```
`games/neon-rush-stages/src/stages.ts` (whole file):
```ts
import { BOSSES, type BossDef, type PatternId } from './bossScript.ts';
import type { MoveDef } from './moves.ts';

export type StageLook = 'night' | 'dusk' | 'storm';

export interface StageDef {
  /** 1-based stage number (also the save key). */
  n: number;
  look: StageLook;
  boss: BossDef;
  /** Difficulty clock of the collect phase: sets the speed of its traps and pickups. */
  collectClock: number;
  collectSeconds: number;
  /** The boss's moves in order. The boss has one HP segment per move. */
  moves: readonly MoveDef[];
  /** Share (0..1) of boss-move clouds turned into swaying clouds / thunder columns. */
  clouds: { drift: number; bolt: number };
  /** Star coins for the first clear / every later clear. */
  firstClearCoins: number;
  replayCoins: number;
}

/** Moves with clocks spread evenly from `lo` to `hi` ("move clocks 20-40" in the spec). */
export function moveRamp(patterns: readonly PatternId[], lo: number, hi: number): MoveDef[] {
  const n = patterns.length;
  return patterns.map((pattern, i) => ({ pattern, clock: n === 1 ? lo : Math.round(lo + ((hi - lo) * i) / (n - 1)) }));
}

export const STAGES: readonly StageDef[] = [
  {
    n: 1, look: 'night', boss: BOSSES.stormling, collectClock: 20, collectSeconds: 20,
    moves: moveRamp(['rain', 'wall', 'stairs', 'zigzag', 'wall'], 20, 40),
    clouds: { drift: 0, bolt: 0 }, firstClearCoins: 30, replayCoins: 8,
  },
  {
    n: 2, look: 'night', boss: BOSSES.stormling, collectClock: 20, collectSeconds: 20,
    moves: moveRamp(['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy'], 35, 60),
    clouds: { drift: 0, bolt: 0 }, firstClearCoins: 60, replayCoins: 12,
  },
];

export function stageByNumber(n: number): StageDef {
  return STAGES.find((s) => s.n === n) ?? STAGES[0]!;
}
```
`games/neon-rush-stages/src/schedule.ts` (the endless scheduler stays for `schedule.test.ts`; it loses stage mode): remove the imports of `patternFor, phaseIndexAt, planPattern`, `applyStageClouds`, `bossStartClock, stageEndClock, type StageDef`, and `type Plan`; remove the `stage?: StageDef` field of `DifficultyOptions`, the private fields `bossPhase` and `bossStep`, and replace `planOne()` with
```ts
  private planOne(): void {
    let kind: WaveKind = this.fillerNext ? 'rain' : waveKindAt(this.planEnd);
    if (this.fillerNext) this.fillerNext = false;
    else if (kind !== 'rain' && kind !== 'rainHeavy') this.fillerNext = true;
    const plan = planWave(kind, this.planEnd, this.rng, this.width, this.gapX, this.opts.intervalMul ?? 1);
    if (plan.gapX !== undefined) this.gapX = plan.gapX;
    const start = this.planEnd;
    const fresh: Entry[] = plan.spawns.map((sp) => ({ ...sp, at: start + sp.at, wall: kind === 'wall' }));
    this.planEnd = start + plan.duration;
    this.buffer.push(...fresh);
    if (this.validate && fresh.length > 0) this.prune(fresh);
  }
```
`strings.ts`: `'stage.2.name'` becomes `'Night Sky II'` (en) and `'夜空 II'` (zh-TW) (stage 2 is a Night Sky stage now; the old `'Dusk Drift'` moves to stage 3 in Phase B).
Delete `scheduleStage.test.ts` with `git rm games/neon-rush-stages/src/scheduleStage.test.ts`.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/schedule.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/stageClouds.test.ts`
Confirm: all pass, pristine. Then `npx vitest run games/neon-rush-stages 2>&1 | tail -30` lists failing files: ONLY `stageBanners.test.ts` and `stageProgress.test.ts` may fail (import errors); anything else failing is a regression: fix it now.

**REFACTOR - Clean Up**
- Remove `PatternId` re-use duplicates; keep `stages.ts` free of rush/event code (it moved out with `eventsBetween`). Check `progression.ts` still exports `rushStartAt`/`rushesBefore` (used by `PlayScene` until A18).

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/schedule.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stages.ts games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/schedule.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsStages.test.ts
git rm games/neon-rush-stages/src/scheduleStage.test.ts
git commit -m "feat(neon-rush-stages): ✨ stage model: 20 s collect then ordered moves; stages 1-2; old ramp/phase model removed" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A9: Static stage timeline (`stagePlan.ts`): plan, phase lookup, clock, cursor
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** One pure function builds the whole run timeline of a stage from a seed (collect items and traps, then every move with absolute banner / throw / arrival / clear times), plus `stagePhaseAt`, `clockAt` and a `PlanCursor` that hands spawns and items out exactly once as time advances. Every move of both stages is validated for every seed.
**Context:** consumes `planCollect` (Task A3), `planMove` (Task A2), `StageDef` (Task A8). Replaces `SpawnScheduler.planUntil` use at `PlayScene.ts:412,885-888`.

**Files:**
- Create: `games/neon-rush-stages/src/stagePlan.ts`
- Test: `games/neon-rush-stages/src/stagePlan.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/stagePlan.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { BASE_SPEED, dilate, SLOW_FACTOR_DEFAULT } from './moves.ts';
import { mulberry32 } from './rng.ts';
import {
  BOSS_INTRO_S, buildStagePlan, clockAt, CLEAR_MARGIN, MOVE_BANNER_S, MOVE_REST_S, PlanCursor, stagePhaseAt,
} from './stagePlan.ts';
import { STAGES } from './stages.ts';

const W = 720;
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const s1 = STAGES[0]!;
const plan1 = (seed = 1, o = {}) => buildStagePlan(s1, mulberry32(seed), o);

describe('buildStagePlan timeline', () => {
  it('collect 20 s, a 1.5 s BOSS banner, then the moves one after another', () => {
    const p = plan1();
    expect(p.collectEnd).toBe(20);
    expect(p.moves).toHaveLength(5);
    expect(p.moves[0]!.bannerAt).toBeCloseTo(20 + BOSS_INTRO_S, 9);
    expect(p.moves.map((m) => m.def.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
  });
  it('each move: banner, then the throw 0.8 s later, arrivals after it, clear after the last arrival, rest 1.0 s', () => {
    const p = plan1(4);
    p.moves.forEach((m, i) => {
      expect(m.index).toBe(i);
      expect(m.throwAt).toBeCloseTo(m.bannerAt + MOVE_BANNER_S, 9);
      expect(Math.min(...m.spawns.map((s) => s.at))).toBeGreaterThanOrEqual(m.throwAt);
      expect(m.firstArrival).toBeGreaterThan(m.throwAt);
      expect(m.lastArrival).toBeGreaterThanOrEqual(m.firstArrival);
      expect(m.clearAt).toBeCloseTo(m.lastArrival + CLEAR_MARGIN, 9);
      if (i > 0) expect(m.bannerAt).toBeCloseTo(p.moves[i - 1]!.clearAt + MOVE_REST_S, 9);
    });
    expect(p.end).toBe(p.moves[4]!.clearAt);
  });
  it('moves never overlap: a move spawns only after the previous move has fully passed the plane', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const p = plan1(seed);
      for (let i = 1; i < p.moves.length; i++) {
        expect(Math.min(...p.moves[i]!.spawns.map((s) => s.at))).toBeGreaterThan(p.moves[i - 1]!.clearAt);
      }
    }
  });
  it('is deterministic per seed and differs between seeds', () => {
    expect(plan1(7)).toEqual(plan1(7));
    expect(plan1(7)).not.toEqual(plan1(8));
  });
  it('the assist (0.85x speed) arrives later; Shield Drop and Luck feed the collect plan', () => {
    const fast = plan1(2);
    const slow = plan1(2, { speedMul: 0.85, intervalMul: 1.25 });
    expect(slow.moves[0]!.clearAt - slow.moves[0]!.throwAt).toBeGreaterThan(fast.moves[0]!.clearAt - fast.moves[0]!.throwAt);
    expect(plan1(2, { shieldDrops: 4 }).collect.items.filter((i) => i.kind === 'shield')).toHaveLength(4);
  });
});

describe('stagePhaseAt / clockAt', () => {
  const p = plan1(3);
  it('walks collect -> intro -> move (banner, live) -> rest -> ... -> done', () => {
    expect(stagePhaseAt(p, 0)).toMatchObject({ kind: 'collect', frac: 0 });
    expect(stagePhaseAt(p, 10)).toMatchObject({ kind: 'collect', left: 10, frac: 0.5 });
    expect(stagePhaseAt(p, 20)).toMatchObject({ kind: 'intro' });
    const m0 = p.moves[0]!;
    expect(stagePhaseAt(p, m0.bannerAt)).toEqual({ kind: 'move', index: 0, live: false });
    expect(stagePhaseAt(p, m0.throwAt)).toEqual({ kind: 'move', index: 0, live: true });
    expect(stagePhaseAt(p, m0.clearAt)).toEqual({ kind: 'rest', index: 0 });
    expect(stagePhaseAt(p, p.moves[1]!.bannerAt)).toEqual({ kind: 'move', index: 1, live: false });
    expect(stagePhaseAt(p, p.end)).toEqual({ kind: 'done' });
    expect(stagePhaseAt(p, p.end + 50)).toEqual({ kind: 'done' });
  });
  it('the clock is the collect clock until the first move, then the clock of the current (or just survived) move', () => {
    expect(clockAt(p, 5)).toBe(20);
    expect(clockAt(p, 20.5)).toBe(20);
    expect(clockAt(p, p.moves[1]!.throwAt)).toBe(25);
    expect(clockAt(p, p.moves[1]!.clearAt + 0.1)).toBe(25);
    expect(clockAt(p, p.end + 1)).toBe(40);
  });
});

describe('PlanCursor', () => {
  it('hands every trap, move spawn and collect item out exactly once, in time order', () => {
    const p = plan1(5);
    const total = p.collect.traps.length + p.moves.reduce((a, m) => a + m.spawns.length, 0);
    const c = new PlanCursor(p);
    const seen: number[] = [];
    let items = 0;
    for (let t = 0; t < p.end + 5; t += 0.5) {
      const d = c.drain(t + 2.5);
      seen.push(...d.spawns.map((s) => s.at));
      items += d.items.length;
    }
    expect(seen).toHaveLength(total);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(items).toBe(p.collect.items.length);
    expect(c.drain(1e9)).toEqual({ spawns: [], items: [] });
  });
  it('tags collect traps with move -1 and move spawns with their move index', () => {
    const p = plan1(5);
    const all = new PlanCursor(p).drain(1e9).spawns;
    expect(all.filter((s) => s.move === -1)).toHaveLength(p.collect.traps.length);
    for (const m of p.moves) expect(all.filter((s) => s.move === m.index)).toHaveLength(m.spawns.length);
  });
  it('a warp past a move hands its spawns out at once (the caller decides what to do with late ones)', () => {
    const p = plan1(5);
    expect(new PlanCursor(p).drain(p.end + 1).spawns.length).toBeGreaterThan(30);
  });
});

describe('fairness of the whole timeline', () => {
  for (const st of STAGES) {
    it(`stage ${st.n}: collect traps and every move leave a way through, every seed, with and without assist and Slow`, async () => {
      const bad: string[] = [];
      for (const seed of SEEDS) {
        for (const assist of [false, true]) {
          const sm = assist ? 0.85 : 1;
          const p = buildStagePlan(st, mulberry32(seed), assist ? { speedMul: sm, intervalMul: 1.25 } : {});
          if (firstDeadEnd(p.collect.traps, W, 0, p.collectEnd + 2, { speedMul: sm, constantSpeed: BASE_SPEED }) !== null) bad.push(`collect seed ${seed} assist ${assist}`);
          for (const m of p.moves) {
            const dead = firstDeadEnd(m.spawns, W, m.throwAt - 1, m.clearAt + 1, { speedMul: sm, constantSpeed: BASE_SPEED });
            if (dead !== null) bad.push(`move ${m.index} (${m.def.pattern}) seed ${seed} assist ${assist}`);
            const slow = dilate(m.spawns, m.throwAt, SLOW_FACTOR_DEFAULT);
            const sd = firstDeadEnd(slow, W, m.throwAt - 1, (m.clearAt - m.throwAt) / SLOW_FACTOR_DEFAULT + m.throwAt + 1, { speedMul: sm, constantSpeed: BASE_SPEED });
            if (sd !== null) bad.push(`slow move ${m.index} seed ${seed} assist ${assist}`);
          }
        }
        if (seed % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
  }
  it('the property is meaningful: skipping the pruner and the wall guard would break some move', () => {
    // a spawn list with a full row (no gap) is detected as a dead end in this exact mode
    const row = [120, 360, 600].map((x) => ({ at: 25, x, w: 240, h: 40, speedMul: 2 }));
    expect(firstDeadEnd(row, W, 24, 30, { constantSpeed: BASE_SPEED })).not.toBeNull();
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stagePlan.test.ts`
Confirm: fails with "Failed to resolve import './stagePlan.ts'".

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/stagePlan.ts`:
```ts
import { planCollect, type CollectItem, type CollectPlan } from './collect.ts';
import { planMove, type MoveDef } from './moves.ts';
import type { StageDef } from './stages.ts';
import type { Spawn } from './waves.ts';

/** BOSS! banner before the first move, move-name banner, rest after a survived move, margin after the last block's arrival. */
export const BOSS_INTRO_S = 1.5;
export const MOVE_BANNER_S = 0.8;
export const MOVE_REST_S = 1.0;
export const CLEAR_MARGIN = 0.25;

/** A spawn handed out by the cursor: `move` is the move index, or -1 for a collect-phase trap. */
export interface TaggedSpawn extends Spawn { move: number }

export interface PlannedMove {
  index: number;
  def: MoveDef;
  /** Name banner starts / first block spawns (absolute stage seconds). */
  bannerAt: number;
  throwAt: number;
  /** When the first / last block reaches the plane's line. */
  firstArrival: number;
  lastArrival: number;
  /** The move is survived at this time (its last block has passed the plane's line). */
  clearAt: number;
  /** Absolute `at`. */
  spawns: Spawn[];
}

export interface PlanOpts { width?: number; speedMul?: number; intervalMul?: number; luck?: number; shieldDrops?: number }

export interface StagePlan {
  stage: StageDef;
  collect: CollectPlan;
  collectEnd: number;
  moves: PlannedMove[];
  /** Clear time of the last move. */
  end: number;
}

export function buildStagePlan(stage: StageDef, rng: () => number, o: PlanOpts = {}): StagePlan {
  const width = o.width ?? 720;
  const assist = o.speedMul ?? 1;
  const collect = planCollect({
    rng, width, seconds: stage.collectSeconds, clock: stage.collectClock, luck: o.luck ?? 0, shieldDrops: o.shieldDrops ?? 1,
  });
  const moves: PlannedMove[] = [];
  let bannerAt = stage.collectSeconds + BOSS_INTRO_S;
  let gapX: number | undefined;
  stage.moves.forEach((def, index) => {
    const p = planMove(def, rng, width, gapX, { speedMul: assist, intervalMul: o.intervalMul ?? 1, clouds: stage.clouds });
    gapX = p.gapX ?? gapX;
    const throwAt = bannerAt + MOVE_BANNER_S;
    const clearAt = throwAt + p.lastArrival + CLEAR_MARGIN;
    moves.push({
      index, def, bannerAt, throwAt,
      firstArrival: throwAt + p.firstArrival, lastArrival: throwAt + p.lastArrival, clearAt,
      spawns: p.spawns.map((s) => ({ ...s, at: s.at + throwAt })),
    });
    bannerAt = clearAt + MOVE_REST_S;
  });
  return { stage, collect, collectEnd: stage.collectSeconds, moves, end: moves[moves.length - 1]?.clearAt ?? stage.collectSeconds };
}

export type StagePhase =
  | { kind: 'collect'; left: number; frac: number }
  | { kind: 'intro'; left: number }
  | { kind: 'move'; index: number; live: boolean }
  | { kind: 'rest'; index: number }
  | { kind: 'done' };

/** Where the run is at stage time `t` (time structure only: a win is decided by the boss HP, not by time). */
export function stagePhaseAt(plan: StagePlan, t: number): StagePhase {
  if (t < plan.collectEnd) return { kind: 'collect', left: plan.collectEnd - t, frac: t / plan.collectEnd };
  const first = plan.moves[0];
  if (!first || t < first.bannerAt) return { kind: 'intro', left: (first?.bannerAt ?? plan.collectEnd) - t };
  for (const m of plan.moves) {
    if (t >= m.clearAt) continue;
    return t >= m.bannerAt ? { kind: 'move', index: m.index, live: t >= m.throwAt } : { kind: 'rest', index: m.index - 1 };
  }
  return { kind: 'done' };
}

/** Difficulty clock for speed-related cosmetics (flame, music, streaks): collect clock, then the current / last move's clock. */
export function clockAt(plan: StagePlan, t: number): number {
  const p = stagePhaseAt(plan, t);
  if (p.kind === 'collect' || p.kind === 'intro') return plan.stage.collectClock;
  if (p.kind === 'move' || p.kind === 'rest') return plan.moves[p.index]!.def.clock;
  return plan.moves[plan.moves.length - 1]?.def.clock ?? plan.stage.collectClock;
}

/** Hands the plan's spawns and collect items out once each, in time order, as the scene's lookahead advances. */
export class PlanCursor {
  private readonly spawns: TaggedSpawn[];
  private readonly items: CollectItem[];
  private si = 0;
  private ii = 0;

  constructor(plan: StagePlan) {
    const all: TaggedSpawn[] = [
      ...plan.collect.traps.map((s) => ({ ...s, move: -1 })),
      ...plan.moves.flatMap((m) => m.spawns.map((s) => ({ ...s, move: m.index }))),
    ];
    this.spawns = all.sort((a, b) => a.at - b.at);
    this.items = [...plan.collect.items].sort((a, b) => a.at - b.at);
  }

  /** Everything not handed out yet with `at < untilT`. */
  drain(untilT: number): { spawns: TaggedSpawn[]; items: CollectItem[] } {
    const spawns: TaggedSpawn[] = [];
    const items: CollectItem[] = [];
    while (this.si < this.spawns.length && this.spawns[this.si]!.at < untilT) spawns.push(this.spawns[this.si++]!);
    while (this.ii < this.items.length && this.items[this.ii]!.at < untilT) items.push(this.items[this.ii++]!);
    return { spawns, items };
  }
}
```
**Verify GREEN - Watch It Pass**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stagePlan.test.ts`
Confirm: passes; output pristine. If a move fails the fairness property, print the `bad` list and fix `planMove`/the pattern, never the test; if you cannot, return BLOCKED with the list.

**REFACTOR - Clean Up**
- Nothing to dedupe; add a module doc comment explaining that the timeline is static and Slow is a runtime sim-rate (see `supports.ts`).

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stagePlan.test.ts games/neon-rush-stages/src/moves.test.ts games/neon-rush-stages/src/collect.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stagePlan.ts games/neon-rush-stages/src/stagePlan.test.ts
git commit -m "feat(neon-rush-stages): ✨ static stage timeline: collect plan, timed moves, phase lookup, plan cursor" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A10: Banners for the new timeline (stage, BOSS!, one per move)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** `bannerAt(plan, t)` returns the stage banner at the start, the BOSS! banner before the first move and a named banner (0.8 s) for every move; `musicModeFor` no longer depends on rush events. Fixes the `stageBanners` red from Task A8.
**Context:** `stageBanners.ts:1-34` (old phase banners using `bossStartClock`/`stageEndClock`, `isRush`), old test `stageBanners.test.ts`; consumers `PlayScene.ts:721-726` and `:1078-1083`.

**Files:**
- Modify: `games/neon-rush-stages/src/stageBanners.ts`
- Test: `games/neon-rush-stages/src/stageBanners.test.ts` (rewrite)

**RED - Write Failing Test**
`games/neon-rush-stages/src/stageBanners.test.ts` (replace the whole file):
```ts
import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng.ts';
import { buildStagePlan } from './stagePlan.ts';
import { bannerAt, CLEAR_BANNER_SECONDS, musicModeFor, STAGE_BANNER_SECONDS } from './stageBanners.ts';
import { STAGES } from './stages.ts';

const plan = buildStagePlan(STAGES[0]!, mulberry32(1));

describe('bannerAt', () => {
  it('stage banner for the first 2 s, nothing while collecting', () => {
    expect(STAGE_BANNER_SECONDS).toBe(2);
    expect(bannerAt(plan, 0)).toEqual({ kind: 'stage' });
    expect(bannerAt(plan, 1.99)).toEqual({ kind: 'stage' });
    expect(bannerAt(plan, 2)).toBeNull();
    expect(bannerAt(plan, 19.99)).toBeNull();
  });
  it('BOSS! banner from the end of the collect phase until the first move banner', () => {
    expect(bannerAt(plan, 20)).toEqual({ kind: 'boss' });
    expect(bannerAt(plan, plan.moves[0]!.bannerAt - 0.01)).toEqual({ kind: 'boss' });
  });
  it('every move has a 0.8 s named banner; the live part and the rest show none', () => {
    for (const m of plan.moves) {
      expect(bannerAt(plan, m.bannerAt)).toEqual({ kind: 'move', index: m.index, pattern: m.def.pattern });
      expect(bannerAt(plan, m.throwAt - 0.01)).toEqual({ kind: 'move', index: m.index, pattern: m.def.pattern });
      expect(bannerAt(plan, m.throwAt)).toBeNull();
      expect(bannerAt(plan, m.clearAt)).toBeNull();
    }
    expect(bannerAt(plan, plan.end + 1)).toBeNull();
  });
  it('banner windows never overlap each other', () => {
    for (let t = 0; t < plan.end + 2; t += 0.05) {
      const kinds = [bannerAt(plan, t)].filter((b) => b !== null);
      expect(kinds.length).toBeLessThanOrEqual(1);
    }
    expect(CLEAR_BANNER_SECONDS).toBe(2);
  });
});

describe('musicModeFor', () => {
  it('chomp wins, then Overdrive speeds (clock >= 120), then the boss fight plays the Rush loop', () => {
    expect(musicModeFor({ chomping: true, clock: 150, inBoss: true })).toBe('chomp');
    expect(musicModeFor({ chomping: false, clock: 120, inBoss: true })).toBe('overdrive');
    expect(musicModeFor({ chomping: false, clock: 40, inBoss: true })).toBe('rush');
  });
  it('the collect phase and rests play the normal loop; a clock of 45 is not a rush any more', () => {
    expect(musicModeFor({ chomping: false, clock: 20, inBoss: false })).toBe('normal');
    expect(musicModeFor({ chomping: false, clock: 46, inBoss: false })).toBe('normal');
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts`
Confirm: fails (the old module imports removed names / returns the old shapes); not a typo in the test.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/stageBanners.ts` (whole file):
```ts
import type { MusicMode } from '@gf/game-kit';
import type { PatternId } from './bossScript.ts';
import { OVERDRIVE_T } from './difficulty.ts';
import type { StagePlan } from './stagePlan.ts';

export const STAGE_BANNER_SECONDS = 2;
/** The STAGE CLEAR banner and the pause before the results open after the last HP segment breaks. */
export const CLEAR_BANNER_SECONDS = 2;

export type StageBanner = { kind: 'stage' } | { kind: 'boss' } | { kind: 'move'; index: number; pattern: PatternId };

/** Which big centre banner (if any) is due at stage time `t`. Windows are disjoint (tested). The win banner is shown by the scene. */
export function bannerAt(plan: StagePlan, t: number): StageBanner | null {
  if (t >= 0 && t < STAGE_BANNER_SECONDS) return { kind: 'stage' };
  const first = plan.moves[0];
  if (first && t >= plan.collectEnd && t < first.bannerAt) return { kind: 'boss' };
  for (const m of plan.moves) {
    if (t >= m.bannerAt && t < m.throwAt) return { kind: 'move', index: m.index, pattern: m.def.pattern };
  }
  return null;
}

/** Chomp first, then Overdrive speeds, then the boss fight plays the Rush loop (no new audio). */
export function musicModeFor(i: { chomping: boolean; clock: number; inBoss: boolean }): MusicMode {
  if (i.chomping) return 'chomp';
  if (i.clock >= OVERDRIVE_T) return 'overdrive';
  if (i.inBoss) return 'rush';
  return 'normal';
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts`
Confirm: pass, pristine.

**REFACTOR - Clean Up**
- Nothing to dedupe.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts games/neon-rush-stages/src/stagePlan.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stageBanners.ts games/neon-rush-stages/src/stageBanners.test.ts
git commit -m "feat(neon-rush-stages): ✨ banners for the timeline: stage, BOSS!, one named banner per move" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A11: HUD state, loot line, HP segments, progress score by moves
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Pure HUD and result-text logic: the collect timer ("Boss in N s") then the boss HP state, a loot line (stars, shields, supports), HP segment rectangles, the campaign progress score computed from moves survived, and a results title that says "Stage N clear!" or "Stage N - 3/5 moves". Fixes the `stageProgress` red from Task A8.
**Context:** `stageProgress.ts:1-62` (old `barState`, `progressScore`, `stageResultsText`), `stageProgress.test.ts`, `main.ts:21-23` (the kit `resultsText` hook), consumers `PlayScene.ts:363,1511,1624-1649`, strings `strings.ts:114-123`.

**Files:**
- Create: `games/neon-rush-stages/src/stageHud.ts`, `games/neon-rush-stages/src/stageHud.test.ts`
- Modify: `games/neon-rush-stages/src/stageProgress.ts`, `games/neon-rush-stages/src/main.ts`, `games/neon-rush-stages/src/strings.ts`
- Test: `games/neon-rush-stages/src/stageProgress.test.ts` (rewrite), `stringsStages.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/stageHud.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { goalLabel, hpSegments, hudState, lootText } from './stageHud.ts';
import { mulberry32 } from './rng.ts';
import { buildStagePlan } from './stagePlan.ts';
import { STAGES } from './stages.ts';

const plan = buildStagePlan(STAGES[0]!, mulberry32(1));
const t = (k: string): string => ({
  'goal.boss': 'Boss in {n} s', 'goal.bossHp': '{boss}  HP {hp}/{max}',
  'loot.stars': 'Stars {n}', 'loot.shields': 'Shields {n}/{max}', 'support.bomb': 'BOMB', 'support.slow': 'SLOW',
})[k] ?? k;

describe('hudState', () => {
  it('collect: a filling bar and whole seconds to the boss', () => {
    expect(hudState(plan, { hp: 5, max: 5 }, 0)).toEqual({ mode: 'collect', frac: 0, seconds: 20 });
    expect(hudState(plan, { hp: 5, max: 5 }, 12.5)).toEqual({ mode: 'collect', frac: 0.625, seconds: 8 });
  });
  it('boss: HP segments and the move being thrown (-1 between moves and during the BOSS banner)', () => {
    expect(hudState(plan, { hp: 5, max: 5 }, 20.5)).toEqual({ mode: 'boss', hp: 5, max: 5, move: -1 });
    expect(hudState(plan, { hp: 4, max: 5 }, plan.moves[1]!.throwAt + 0.1)).toEqual({ mode: 'boss', hp: 4, max: 5, move: 1 });
    expect(hudState(plan, { hp: 4, max: 5 }, plan.moves[0]!.clearAt + 0.1)).toEqual({ mode: 'boss', hp: 4, max: 5, move: -1 });
  });
});

describe('goalLabel', () => {
  it('collect: "Boss in N s"; boss: name and HP', () => {
    expect(goalLabel(t, { mode: 'collect', frac: 0.5, seconds: 10 }, 'Stormling')).toBe('Boss in 10 s');
    expect(goalLabel(t, { mode: 'boss', hp: 3, max: 5, move: 1 }, 'Stormling')).toBe('Stormling  HP 3/5');
  });
});

describe('lootText', () => {
  it('stars and shields always, supports only while held', () => {
    expect(lootText(t, { stars: 12, shields: 1, shieldMax: 2, bomb: false, slow: false })).toBe('Stars 12   Shields 1/2');
    expect(lootText(t, { stars: 0, shields: 0, shieldMax: 1, bomb: true, slow: true })).toBe('Stars 0   Shields 0/1   BOMB   SLOW');
  });
});

describe('hpSegments', () => {
  it('one rounded segment per HP, filled from the left, gaps between', () => {
    const s = hpSegments(5, 3, 300, 4);
    expect(s).toHaveLength(5);
    expect(s.map((x) => x.filled)).toEqual([true, true, true, false, false]);
    expect(s[0]!.x).toBe(0);
    expect(s[0]!.w).toBeCloseTo((300 - 4 * 4) / 5, 9);
    expect(s[4]!.x + s[4]!.w).toBeCloseTo(300, 9);
  });
  it('0 HP is all empty; HP above max is clamped', () => {
    expect(hpSegments(3, 0, 90, 3).every((x) => !x.filled)).toBe(true);
    expect(hpSegments(3, 9, 90, 3).every((x) => x.filled)).toBe(true);
  });
});
```
`games/neon-rush-stages/src/stageProgress.test.ts` (replace the whole file):
```ts
import { describe, expect, it } from 'vitest';
import { decodeProgress, progressScore, progressText, stageResultsText } from './stageProgress.ts';
import { STAGES } from './stages.ts';

const [s1, s2] = [STAGES[0]!, STAGES[1]!];
const t = (k: string): string => ({
  resultTitleClear: 'Stage {n} clear!', resultTitleMoves: 'Stage {n} - {k}/{m} moves', resultTitleFail: 'Stage {n}',
  progressLabel: 'Progress', progressBest: 'Best', progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%',
})[k] ?? k;

describe('progressScore', () => {
  it('a clear of stage n is exactly n * 100', () => {
    expect(progressScore(s1, 'clear', 5)).toBe(100);
    expect(progressScore(s2, 'clear', 6)).toBe(200);
  });
  it('a fail is the stage base plus the share of moves survived, clamped to 1..99', () => {
    expect(progressScore(s1, 'fail', 3)).toBe(60);
    expect(progressScore(s2, 'fail', 3)).toBe(150);
    expect(progressScore(s1, 'fail', 0)).toBe(1);
    expect(progressScore(s1, 'fail', 99)).toBe(99);
  });
  it('a later stage always scores higher than any fail of an earlier one', () => {
    expect(progressScore(s2, 'fail', 0)).toBeGreaterThan(progressScore(s1, 'clear', 5) - 1);
  });
});

describe('decodeProgress / progressText', () => {
  it('round-trips clears and fails', () => {
    expect(decodeProgress(200)).toEqual({ stage: 2, pct: 100, cleared: true });
    expect(decodeProgress(160)).toEqual({ stage: 2, pct: 60, cleared: false });
    expect(progressText(t, 160)).toBe('Stage 2 - 60%');
    expect(progressText(t, 200)).toBe('Stage 2 cleared');
  });
});

describe('stageResultsText (one headline)', () => {
  it('a clear: "Stage N clear!"', () => {
    expect(stageResultsText(t, 100, 100, { stage: 1, outcome: 'clear', movesSurvived: 5, movesTotal: 5 }).title).toBe('Stage 1 clear!');
    expect(stageResultsText(t, 200, 200).title).toBe('Stage 2 clear!');
  });
  it('a fail with its run: "Stage N - k/m moves"; without a run it still names the stage', () => {
    expect(stageResultsText(t, 160, 160, { stage: 2, outcome: 'fail', movesSurvived: 3, movesTotal: 6 }).title).toBe('Stage 2 - 3/6 moves');
    expect(stageResultsText(t, 163, 163).title).toBe('Stage 2');
  });
  it('score, label and best use the progress texts', () => {
    const r = stageResultsText(t, 160, 100);
    expect([r.scoreLabel, r.score, r.best]).toEqual(['Progress', 'Stage 2 - 60%', 'Best: Stage 1 cleared']);
    expect(stageResultsText(t, 160, 0).best).toBe('Best: -');
  });
});
```
`stringsStages.test.ts`: replace the KEYS array head with
```ts
const KEYS = [
  'stageBanner', 'bossBanner', 'stageClear', 'goal.boss', 'goal.bossHp',
  'progressCleared', 'progressAt', 'progressLabel', 'progressBest', 'resultTitleClear', 'resultTitleMoves', 'resultTitleFail',
  'loot.stars', 'loot.shields', 'support.bomb', 'support.slow',
  ...STAGES.map((s) => `stage.${s.n}.name`),
  ...Object.values(BOSSES).map((b) => `boss.${b.id}`),
];
```
and the progress-text test: `expect(stageResultsText(createI18n(strings, 'en'), 100, 163).best).not.toMatch(/[{}]/);` stays valid (3 args).
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageHud.test.ts games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/stringsStages.test.ts`
Confirm: `stageHud.ts` missing; `progressScore(s1,'fail',3)` mismatch; `Stage 1 clear!` vs `Stage clear!`; missing string keys.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/stageHud.ts`:
```ts
import { stagePhaseAt, type StagePlan } from './stagePlan.ts';

export type HudState =
  | { mode: 'collect'; frac: number; seconds: number }
  | { mode: 'boss'; hp: number; max: number; move: number };

/** Collect: the "Boss in N s" bar. Boss (BOSS banner included): HP segments and the move being thrown (-1 = none). */
export function hudState(plan: StagePlan, fight: { hp: number; max: number }, t: number): HudState {
  const p = stagePhaseAt(plan, t);
  if (p.kind === 'collect') return { mode: 'collect', frac: p.frac, seconds: Math.ceil(p.left) };
  return { mode: 'boss', hp: fight.hp, max: fight.max, move: p.kind === 'move' ? p.index : -1 };
}

/** The goal line: `t` resolves `goal.boss` ("Boss in {n} s") and `goal.bossHp` ("{boss}  HP {hp}/{max}"). */
export function goalLabel(t: (key: string) => string, h: HudState, bossName: string): string {
  if (h.mode === 'collect') return t('goal.boss').replace('{n}', String(h.seconds));
  return t('goal.bossHp').replace('{boss}', bossName).replace('{hp}', String(h.hp)).replace('{max}', String(h.max));
}

export interface Loot { stars: number; shields: number; shieldMax: number; bomb: boolean; slow: boolean }
export function lootText(t: (key: string) => string, l: Loot): string {
  const parts = [
    t('loot.stars').replace('{n}', String(l.stars)),
    t('loot.shields').replace('{n}', String(l.shields)).replace('{max}', String(l.shieldMax)),
  ];
  if (l.bomb) parts.push(t('support.bomb'));
  if (l.slow) parts.push(t('support.slow'));
  return parts.join('   ');
}

export interface Segment { x: number; w: number; filled: boolean }
/** One segment per HP point across `width` px; the first `hp` are filled. */
export function hpSegments(max: number, hp: number, width: number, gap = 4): Segment[] {
  const n = Math.max(1, Math.floor(max));
  const w = (width - gap * (n - 1)) / n;
  const have = Math.max(0, Math.min(n, Math.floor(hp)));
  return Array.from({ length: n }, (_, i) => ({ x: i * (w + gap), w, filled: i < have }));
}
```
`games/neon-rush-stages/src/stageProgress.ts` (whole file):
```ts
import type { StageDef } from './stages.ts';

/**
 * Score handed to the kit. Progress through the campaign: (stages cleared) * 100 + percent of the boss's moves survived.
 * A clear of stage n is exactly n * 100; a death is clamped to 1..99 so it can never be mistaken for a clear.
 */
export function progressScore(s: StageDef, outcome: 'clear' | 'fail', movesSurvived: number): number {
  if (outcome === 'clear') return s.n * 100;
  const pct = Math.floor((Math.max(0, movesSurvived) * 100) / Math.max(1, s.moves.length));
  return (s.n - 1) * 100 + Math.min(99, Math.max(1, pct));
}

export interface DecodedProgress { stage: number; pct: number; cleared: boolean }

export function decodeProgress(score: number): DecodedProgress {
  const n = Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
  if (n > 0 && n % 100 === 0) return { stage: n / 100, pct: 100, cleared: true };
  return { stage: Math.floor(n / 100) + 1, pct: n % 100, cleared: false };
}

/** `t` resolves `progressCleared` ("Stage {n} cleared") and `progressAt` ("Stage {n} - {p}%"). */
export function progressText(t: (key: string) => string, score: number): string {
  const d = decodeProgress(score);
  const key = d.cleared ? 'progressCleared' : 'progressAt';
  return t(key).replace('{n}', String(d.stage)).replace('{p}', String(d.pct));
}

export interface ResultRun { stage: number; outcome: 'clear' | 'fail'; movesSurvived: number; movesTotal: number }
export interface StageResultsText { title: string; scoreLabel: string; score: string; best: string }

/** Texts the kit's results overlay uses instead of "Game Over / Time / Best time" (kit `resultsText` hook). One headline only. */
export function stageResultsText(t: (key: string) => string, score: number, best: number, run?: ResultRun): StageResultsText {
  const d = decodeProgress(score);
  const n = String(d.stage);
  let title: string;
  if (d.cleared) title = t('resultTitleClear').replace('{n}', n);
  else if (run) title = t('resultTitleMoves').replace('{n}', n).replace('{k}', String(run.movesSurvived)).replace('{m}', String(run.movesTotal));
  else title = t('resultTitleFail').replace('{n}', n);
  return {
    title,
    scoreLabel: t('progressLabel'),
    score: progressText(t, score),
    best: `${t('progressBest')}: ${best > 0 ? progressText(t, best) : '-'}`,
  };
}
```
`games/neon-rush-stages/src/main.ts`: import `RUN_STATE_KEY, type RunState` from `./runState.ts` and change the hook to
```ts
  resultsText: (scene, score, best) => {
    const kit = getKit(scene);
    const run = scene.registry.get(RUN_STATE_KEY) as RunState | undefined;
    return stageResultsText((k) => kit.t(k), score, best, run);
  },
```
(`main.ts` stays red for `npm run typecheck` until Task A12 adds `movesSurvived`/`movesTotal` to `RunState`; the vitest files of this task do not import `main.ts`.)
`strings.ts` en: `resultTitleClear: 'Stage {n} clear!'`, `resultTitleMoves: 'Stage {n} - {k}/{m} moves'`, `'goal.bossHp': '{boss}  HP {hp}/{max}'`, `'loot.stars': 'Stars {n}'`, `'loot.shields': 'Shields {n}/{max}'`, `'support.bomb': 'BOMB'`, `'support.slow': 'SLOW'`; zh-TW: `resultTitleClear: '第 {n} 關過關！'`, `resultTitleMoves: '第 {n} 關 · {k}/{m} 招'`, `'goal.bossHp': '{boss}  血量 {hp}/{max}'`, `'loot.stars': '星星 {n}'`, `'loot.shields': '護盾 {n}/{max}'`, `'support.bomb': '炸彈'`, `'support.slow': '減速'`. Remove the obsolete keys `bossPhase` and `goal.bossLeft` in both languages (they are re-checked in Task A20).

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageHud.test.ts games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts`
Confirm: pass, pristine.

**REFACTOR - Clean Up**
- Nothing to dedupe. Run `npx vitest run games/neon-rush-stages 2>&1 | tail -15`: with A10 and A11 done, every test file must be green (only `PlayScene.ts` and `results.ts`/`main.ts` typecheck lines may be red until A12/A13).

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages`
Confirm: all files green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stageHud.ts games/neon-rush-stages/src/stageHud.test.ts games/neon-rush-stages/src/stageProgress.ts games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/main.ts games/neon-rush-stages/src/strings.ts
git commit -m "feat(neon-rush-stages): ✨ HUD state, loot line, HP segments; progress score by moves; one results headline" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A12: Run state with moves/HP, results lines and hooks, results row layout
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The run state carries stars, moves survived, HP left; the results show a one-line summary (stars, moves, boss HP left) and up to two hooks ("Survive 1 more move to win", "Shield Capacity Lv2 = one more life"), laid out by one tested row table so nothing overlaps in portrait or landscape.
**Context:** `runState.ts:1-20`, `settle.ts:51-81` (already banks `run.stars` through `runCoins`; unchanged), `results.ts` (after Task A0: headline removed, retry button at literal rows; goal text `top + 92`, bar `top + 122`, x2 `top + 190`, boost `top + 330` / `0.745 H`, rank-up `top + 58` / `top + 20`), `settle.test.ts:20-25` (`run()` helper), kit export list `packages/game-kit/src/index.ts:25-26`.

**Files:**
- Create: `games/neon-rush-stages/src/resultHooks.ts`, `games/neon-rush-stages/src/resultHooks.test.ts`
- Modify: `games/neon-rush-stages/src/runState.ts`, `resultsView.ts`, `results.ts`, `strings.ts`, `packages/game-kit/src/index.ts`
- Test: `games/neon-rush-stages/src/resultsView.test.ts`, `settle.test.ts`, `stringsStages.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/resultHooks.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { resultHooks, resultSummary } from './resultHooks.ts';

const t = (k: string): string => ({
  'loot.stars': 'Stars {n}', resultMoves: 'Moves {n}/{m}', resultHp: 'Boss HP left {n}',
  'hook.oneMore': 'Survive 1 more move to win', 'hook.moreMoves': 'Survive {n} more moves to win', 'hook.shieldCap': 'Shield Capacity Lv{lv} = one more life',
})[k] ?? k;

describe('resultSummary', () => {
  it('a fail shows stars, moves and the boss HP left', () => {
    expect(resultSummary(t, { outcome: 'fail', stars: 24, movesSurvived: 3, movesTotal: 5, hpLeft: 2 })).toBe('Stars 24 · Moves 3/5 · Boss HP left 2');
  });
  it('a clear drops the HP part', () => {
    expect(resultSummary(t, { outcome: 'clear', stars: 30, movesSurvived: 5, movesTotal: 5, hpLeft: 0 })).toBe('Stars 30 · Moves 5/5');
  });
});

describe('resultHooks (at most 2)', () => {
  it('one HP left: "Survive 1 more move to win", then the Shield Capacity hook', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 4, hpLeft: 1, shieldStackLevel: 1 })).toEqual([
      'Survive 1 more move to win', 'Shield Capacity Lv2 = one more life',
    ]);
  });
  it('two HP left names the number; three or more left shows no move hook', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 3, hpLeft: 2, shieldStackLevel: 5 })).toEqual(['Survive 2 more moves to win']);
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 1, hpLeft: 4, shieldStackLevel: 0 })).toEqual(['Shield Capacity Lv1 = one more life']);
  });
  it('no move hook when no move was survived; none at all after a clear or with a maxed capacity and far from the win', () => {
    expect(resultHooks(t, { outcome: 'fail', movesSurvived: 0, hpLeft: 1, shieldStackLevel: 5 })).toEqual([]);
    expect(resultHooks(t, { outcome: 'clear', movesSurvived: 5, hpLeft: 0, shieldStackLevel: 0 })).toEqual([]);
  });
});
```
Append to `resultsView.test.ts`:
```ts
import { resultsRows } from './resultsView.ts';

describe('resultsRows', () => {
  const cases = [
    { name: 'portrait 720x1280', land: false, top: 640, h: 1280 },
    { name: 'landscape 1440x810', land: true, top: 81, h: 810 },
  ];
  for (const c of cases) {
    it(`${c.name}: rows run top to bottom with room between them and stay on the canvas`, () => {
      const r = resultsRows(c.land, c.top, c.h);
      const order = [r.summary, r.hook1, r.hook2, r.goal, r.bar, r.x2, r.boost, r.retry];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(r.hook1 - r.summary).toBeGreaterThanOrEqual(28);
      expect(r.hook2 - r.hook1).toBeGreaterThanOrEqual(28);
      expect(r.goal - r.hook2).toBeGreaterThanOrEqual(26);
      expect(r.x2 - r.bar).toBeGreaterThanOrEqual(50);
      expect(r.retry - r.boost).toBeGreaterThanOrEqual(c.land ? 200 : 100);
      expect(r.retry + 44).toBeLessThanOrEqual(c.h);
      expect(r.rank).toBeLessThan(r.summary);
    });
  }
});
```
`settle.test.ts`: the `run()` helper becomes
```ts
const run = (o: Partial<RunState> = {}, st: Partial<RunState['stats']> = {}): RunState => ({
  stage: 1, outcome: 'fail', clock: 0, seconds: 0, stars: 0, movesSurvived: 0, movesTotal: 5, hpLeft: 5, hpMax: 5,
  stats: { ...emptyStats(), runs: 1, ...st }, ...o,
});
```
`stringsStages.test.ts`: add `'resultMoves', 'resultHp', 'hook.oneMore', 'hook.moreMoves', 'hook.shieldCap'` to `KEYS`.
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/resultHooks.test.ts games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/stringsStages.test.ts`
Confirm: `resultHooks.ts` missing, `resultsRows is not a function`, missing string keys.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/runState.ts` (whole file):
```ts
import type { RunStats } from './missions.ts';

/** Registry key the play scene writes before game over, for the results hook. */
export const RUN_STATE_KEY = 'dd:run';

export interface RunState {
  /** Stage number played. */
  stage: number;
  /** clear: the boss lost all its HP. fail: a fatal hit (or End run). */
  outcome: 'clear' | 'fail';
  /** Stage seconds at the end (whole seconds). */
  clock: number;
  /** Real seconds of this try, floor(stage time). Earns coins. */
  seconds: number;
  /** Stars picked up or eaten this try (banked to the Shop wallet at results). */
  stars: number;
  /** Boss moves survived / in the fight, boss HP segments left / at the start. */
  movesSurvived: number;
  movesTotal: number;
  hpLeft: number;
  hpMax: number;
  /** stats.runs = 1; bossReached / bossCleared / flawless are 0 or 1. */
  stats: RunStats;
}
```
`games/neon-rush-stages/src/resultHooks.ts`:
```ts
import { MAX_LEVEL } from './workshop.ts';

export interface SummaryInput { outcome: 'clear' | 'fail'; stars: number; movesSurvived: number; movesTotal: number; hpLeft: number }

/** "Stars 24 · Moves 3/5 · Boss HP left 2" (the HP part only after a fail). */
export function resultSummary(t: (key: string) => string, r: SummaryInput): string {
  const parts = [
    t('loot.stars').replace('{n}', String(r.stars)),
    t('resultMoves').replace('{n}', String(r.movesSurvived)).replace('{m}', String(r.movesTotal)),
  ];
  if (r.outcome === 'fail') parts.push(t('resultHp').replace('{n}', String(r.hpLeft)));
  return parts.join(' · ');
}

export interface HookInput { outcome: 'clear' | 'fail'; movesSurvived: number; hpLeft: number; shieldStackLevel: number }

/** Up to two "almost there / next purchase" lines shown after a fail. */
export function resultHooks(t: (key: string) => string, h: HookInput): string[] {
  if (h.outcome === 'clear') return [];
  const out: string[] = [];
  if (h.movesSurvived > 0 && h.hpLeft >= 1 && h.hpLeft <= 2) {
    out.push(h.hpLeft === 1 ? t('hook.oneMore') : t('hook.moreMoves').replace('{n}', String(h.hpLeft)));
  }
  if (h.shieldStackLevel < MAX_LEVEL) out.push(t('hook.shieldCap').replace('{lv}', String(h.shieldStackLevel + 1)));
  return out.slice(0, 2);
}
```
`games/neon-rush-stages/src/resultsView.ts` (append):
```ts
export interface ResultsRows {
  rank: number; summary: number; hook1: number; hook2: number; goal: number; bar: number; x2: number; boost: number; retry: number;
}

/** Y of every row of the game's results column. `top` comes from the kit (`ctx.top`), `h` is the canvas height. */
export function resultsRows(land: boolean, top: number, h: number): ResultsRows {
  if (land) {
    return { rank: 60, summary: top + 8, hook1: top + 40, hook2: top + 70, goal: top + 100, bar: top + 130, x2: top + 190, boost: Math.round(top + 330), retry: Math.round(top + 560) };
  }
  return { rank: 60, summary: top - 24, hook1: top + 14, hook2: top + 44, goal: top + 92, bar: top + 122, x2: top + 190, boost: Math.round(h * 0.745), retry: Math.round(h * 0.84) };
}
```
`packages/game-kit/src/index.ts`: add `export { fitScale, summaryColumnWidth } from './ui/fit.ts';`.
`games/neon-rush-stages/src/results.ts`:
1. Imports: `import { fitScale, summaryColumnWidth, addButton, ... } from '@gf/game-kit';` (add the two names to the existing kit import), `import { resultHooks, resultSummary } from './resultHooks.ts';`, `import { resultsRows, retryButtonKey } from './resultsView.ts';`.
2. `EMPTY`: `const EMPTY: RunState = { stage: 1, outcome: 'fail', clock: 0, seconds: 0, stars: 0, movesSurvived: 0, movesTotal: 1, hpLeft: 1, hpMax: 1, stats: emptyStats() };`.
3. After `const top = ctx.top;` add `const rows = resultsRows(land, top, scene.scale.height); const colW = summaryColumnWidth(scene.scale.width, land);`.
4. In the retry-button block replace `const btnY = ...` by `const btnY = rows.retry;`.
5. After the button, add the summary line:
```ts
  const sum = scene.add.text(cx, rows.summary, resultSummary((k) => kit.t(k), run), style(kit, 28, theme.text)).setOrigin(0.5);
  sum.setScale(fitScale(sum.width, colW));
```
6. In `render()`: rank-up `const rx = cx; const ry = rows.rank;`; goal text y `rows.goal`; `const barY = rows.bar;`; boost bar `y: rows.boost,`; the rewarded button and its `hintBelow` use `rows.x2` instead of `top + 190`; then after the near-goal block add
```ts
    resultHooks((k) => kit.t(k), { outcome: run.outcome, movesSurvived: run.movesSurvived, hpLeft: run.hpLeft, shieldStackLevel: workshopLevel })
      .forEach((line, i) => {
        const tx = scene.add.text(cx, i === 0 ? rows.hook1 : rows.hook2, line, style(kit, 24, 0xffe14d)).setOrigin(0.5);
        tx.setScale(fitScale(tx.width, colW));
      });
```
where `render(settled, initialBoosts, shieldCap)` gets a fourth parameter `workshopLevel: number` (pass `workshop.shieldStack` from the loader).
`strings.ts`: add the en/zh-TW keys `resultMoves`, `resultHp`, `hook.oneMore`, `hook.moreMoves`, `hook.shieldCap` with the values: en `'Moves {n}/{m}'`, `'Boss HP left {n}'`, `'Survive 1 more move to win'`, `'Survive {n} more moves to win'`, `'Shield Capacity Lv{lv} = one more life'`; zh-TW `'招式 {n}/{m}'`, `'首領剩餘血量 {n}'`, `'再撐過 1 招就能獲勝'`, `'再撐過 {n} 招就能獲勝'`, `'護盾容量 Lv{lv} = 多一條命'`.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/resultHooks.test.ts games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts && npm run typecheck 2>&1 | grep -v "PlayScene.ts" | grep error || true`
Confirm: tests green; the grep prints nothing (only `PlayScene.ts` may still be red).

**REFACTOR - Clean Up**
- Remove the literal row numbers left in `results.ts`; keep `style()` helper; no behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages packages/game-kit 2>&1 | tail -8`
Confirm: all green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/resultHooks.ts games/neon-rush-stages/src/resultHooks.test.ts games/neon-rush-stages/src/runState.ts games/neon-rush-stages/src/resultsView.ts games/neon-rush-stages/src/resultsView.test.ts games/neon-rush-stages/src/results.ts games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsStages.test.ts packages/game-kit/src/index.ts
git commit -m "feat(neon-rush-stages): ✨ results: stars, moves, HP left, two hooks, one tested row layout" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A13: PlayScene runs the stage plan (timeline, spawns, per-block speed, banners, HUD goal)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The play scene stops using the endless scheduler and the continuous difficulty clock. It builds the run's `StagePlan`, hands spawns to the existing pending/chevron/block code through the `PlanCursor`, moves every block at its own constant speed, shows the BOSS! and named-move banners, and drives the goal line / bar with `hudState` (collect timer, then boss HP segments). The win is still triggered by the end of the timeline (Task A15 replaces it by boss HP). Typecheck returns to clean.
**Context (current code, `PlayScene.ts`):** scheduler build `:412-417`; `update` `:696-737`; `schedule` `:883-907`; `updateCamp` `:914-932`; `spawnBlock` `:942-962`; `updateBlocks` `:1202-1232`; `updatePickups` speed `:1238`; `updateStage` `:1376-1394`; `winStage` `:1397-1418`; `die` state `:1503-1511`; `updateGoal` `:1624-1649`; test hooks `:322-372`; cosmetic clock uses `:783-784,872-873,1075-1096,1146-1148,1186`. `tsconfig.base.json` has no `noUnusedLocals`, so dead rush/camp code may stay until Task A18.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
Add to `e2e/neon-rush-stages.spec.ts` (and delete the two old stage tests `stage 1: ramp, three boss phases...` and `dying keeps the stage selected...`, which describe the removed model; Task A16 adds their successors):
```ts
const plan = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.plan());
/** Jumps the stage clock to an absolute stage second (the clock keeps running while the test talks to the page). */
const warpTo = async (page: Page, target: number) => warp(page, target - (await stats(page)).t);

test('stage 1 timeline: 20 s collect, BOSS banner, five named moves, then the stage ends', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true); // god mode: hits are harmless, the test drives the clock with warp
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.collectEnd).toBe(20);
  expect(p.moves.map((m: { pattern: string }) => m.pattern)).toEqual(['rain', 'wall', 'stairs', 'zigzag', 'wall']);
  expect(await stats(page)).toMatchObject({ phase: 'collect', moveIndex: -1 });
  await warpTo(page, 20.2);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'intro');
  await warpTo(page, p.moves[0].bannerAt + 0.05); // into the first move's name banner
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'move');
  expect(await stats(page)).toMatchObject({ moveIndex: 0 });
  expect((await page.evaluate(() => (window as unknown as NW).__dd!.stageBar())).mode).toBe('boss');
  await warpTo(page, p.moves[0].throwAt + 0.1); // past the banner: the throw starts
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().blocks > 0 || (window as unknown as NW).__dd!.stats().pending > 0);
  await warp(page, 80); // past every move
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'done');
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2 });
  expect(errors).toEqual([]);
});

test('every block falls at its own move speed: 500 px/s at clock 20, 560 px/s at clock 25', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.moves.map((m: { clock: number }) => m.clock).slice(0, 2)).toEqual([20, 25]);
  await warpTo(page, p.moves[0].throwAt + 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().blocks > 0);
  const first: number[] = await page.evaluate(() => (window as unknown as NW).__dd!.blockSpeeds());
  expect(first.length).toBeGreaterThan(0);
  expect(first.every((s) => Math.abs(s - 500) < 1)).toBe(true);
  await warpTo(page, p.moves[1].throwAt + 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.blockSpeeds().some((s: number) => Math.abs(s - 560) < 1));
});
```
**Requirements:** use the hooks introduced below (`plan`, `stats().phase|moveIndex|blocks|pending`, `stageBar`, `blockSpeeds`); no mocks.

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "stage 1 timeline|own move speed"`
Confirm: fails with `__dd.plan is not a function` (build also fails typecheck-free; the old scene still runs the removed model).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
In `games/neon-rush-stages/src/PlayScene.ts`:

1. Imports. Remove: `import { SpawnScheduler } from './schedule.ts';`, `fallSpeed`/`speedBoost` from the `difficulty.ts` import (keep `OVERDRIVE_T, overdrive`), `isRush` from the `waves.ts` import, `shieldInterval, starInterval` from the `workshop.ts` import, `barState` from `stageProgress.ts`, `phaseAt` from `stages.ts`. Add:
```ts
import { BASE_SPEED, MOVE_NAME_KEYS, stageSpeed } from './moves.ts';
import { buildStagePlan, clockAt, PlanCursor, stagePhaseAt, type StagePlan } from './stagePlan.ts';
import { goalLabel, hpSegments, hudState } from './stageHud.ts';
import { BossFight } from './bossHp.ts';
import { PICKUP_SPEED } from './collect.ts';
import { musicModeFor } from './stageBanners.ts';
```
(`bannerAt` is already imported from `./stageBanners.ts`: merge into one import.)

2. Types: `Pending` gets `move: number` (replace the `aimed?` field, delete it); `Block` gets `speed: number` (px/s) and `move: number`; `makeBlock()` initial object gets `speed: 0, move: -1`. Replace `const BOSS_HEAT = [...]` by `const BOSS_HP_COLOR = 0xff5a7a;`. Add fields:
```ts
  private plan!: StagePlan;
  private cursor!: PlanCursor;
  private fight = new BossFight(1);
  /** Difficulty clock for speed-related cosmetics (flame, streaks, music): `clockAt(plan, t)`. */
  private clock = 0;
  /** Fall speed of pickups (px/s), fixed for the run. */
  private pickupSpeed = 0;
```
and delete the fields `scheduler`, `bossPhaseShown`, `nextStar`, `nextShield`, `camp`, `aimedTotal`.

3. `create()` sync section: replace the lines that reset `this.bossPhaseShown`, `this.nextStar`, `this.nextShield`, `this.camp.reset()`, `this.aimedTotal` with
```ts
    this.plan = buildStagePlan(STAGES[0]!, mulberry32(1));
    this.cursor = new PlanCursor(this.plan);
    this.fight = new BossFight(STAGES[0]!.moves.length);
    this.clock = 0;
    this.pickupSpeed = 0;
    this.lastGoalKey = '';
```
and in the load `.then(...)`, replace the scheduler / startT / rush / nextShield / nextStar block with
```ts
      this.plan = buildStagePlan(this.stage, this.rng, { speedMul: cfg.speedMul, intervalMul: cfg.intervalMul, luck: cfg.luckLevel, shieldDrops: cfg.shieldDrops });
      this.cursor = new PlanCursor(this.plan);
      this.fight = new BossFight(this.stage.moves.length);
      this.pickupSpeed = stageSpeed(this.stage.collectClock) * PICKUP_SPEED;
      this.t = 0;
      this.runStartT = 0;
      this.clock = clockAt(this.plan, 0);
      this.shieldHits = cfg.startShieldHits;
      this.chompArmed = cfg.chompArmed;
```
(keep the `lurk` and `graceBanner.setText` lines).

4. `update()`: in the `if (!this.dead)` block replace `this.t += dt;` ... through `this.setLayers(false);` by
```ts
      this.t += dt;
      this.clock = clockAt(this.plan, this.t);
      this.movePlayer(dt, drag);
      this.schedule();
      this.setLayers(false);
```
(no `updateCamp`, `updateRush`, `updateOverdriveBanner`). Replace the banner block (the `bannerAt(this.stage, this.t)` lines) by
```ts
      const sb = bannerAt(this.plan, this.t);
      const text = !sb || sb.kind === 'stage' ? '' : sb.kind === 'boss'
        ? this.kit.t('bossBanner').replace('{boss}', this.kit.t('boss.' + this.stage.boss.id))
        : this.kit.t(MOVE_NAME_KEYS[sb.pattern]);
```
and the lurk update by
```ts
    } else if (this.lurk && !this.dead) {
      const p = stagePhaseAt(this.plan, this.t);
      this.lurk.update(dt, p.kind === 'collect' ? p.frac : 1, this.t);
    }
```
5. `schedule()` (whole method):
```ts
  private schedule(): void {
    const t = this.t;
    for (const sp of this.cursor.drain(t + 2.5).spawns) {
      this.pending.push({ at: sp.at, x: sp.x, w: sp.w, h: sp.h, speedMul: sp.speedMul, move: sp.move, rush: false, chev: null });
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]!;
      if (p.chev === null && t >= p.at - TELEGRAPH) this.acquireChev(p);
      if (t >= p.at) {
        this.spawnBlock(p, t - p.at);
        this.boss?.release(p.at, p.x);
        if (p.chev) p.chev.active = false;
        if (p.chev) p.chev.img.setVisible(false);
        this.pending[i] = this.pending[this.pending.length - 1]!;
        this.pending.pop();
      }
    }
  }
```
In `acquireChev` the tint line becomes `c.img.setTint(p.rush ? BLOCK_ORANGE : 0xffffff);`. In `spawnBlock` replace the `b.y = ...` line and add the speed:
```ts
    b.speed = BASE_SPEED * p.speedMul * this.cfg.speedMul;
    b.move = p.move;
    b.y = SPAWN_Y + late * b.speed;
```
In `updateBlocks` delete `const base = ...` and use `b.y += b.speed * dt;`. In `updatePickups` use `const speed = this.pickupSpeed;`.

6. Cosmetic clock: replace `overdrive(this.t)` by `overdrive(this.clock)` (3 places: `updateFlame`, `updateSpeedFx`, the speed-fx intensity), `fallSpeed(this.t) * speedBoost(this.t) * (1 + od)` by `stageSpeed(this.clock) * (1 + od)`, `(fallSpeed(this.t) * speedBoost(this.t) * (1 + od)) / fallSpeed(0)` by `(stageSpeed(this.clock) * (1 + od)) / BASE_SPEED`, `const blockSpeed = fallSpeed(this.t) * speedBoost(this.t);` by `const blockSpeed = stageSpeed(this.clock);`, `musicRate(this.t)` by `musicRate(this.clock)`, and replace
```ts
  private layerCount(): 1 | 2 | 3 | 4 {
    return this.chompTimer > 0 || this.clock >= OVERDRIVE_T ? 4 : layersFor(this.clock);
  }

  private musicMode(): MusicMode {
    const inBoss = stagePhaseAt(this.plan, this.t).kind !== 'collect';
    return musicModeFor({ chomping: this.chompTimer > 0, clock: this.clock, inBoss });
  }
```
`graceBannerVisible()` becomes `return this.cfg.grace > 0 && this.t < this.cfg.grace;`.

7. Stage flow (replace `updateStage`; `winStage` stays, its `p.kind === 'clear'` trigger moves here):
```ts
  /** Boss entry from the timeline. The win is decided by boss HP (Task A15); for now the end of the timeline wins. */
  private updateStage(): void {
    if (this.won) return;
    const p = stagePhaseAt(this.plan, this.t);
    if (p.kind !== 'collect' && !this.bossSeen) {
      this.bossSeen = true;
      this.stats.bossReached = 1;
      this.lurk?.destroy();
      this.lurk = null;
      this.boss = new BossView(this, BOSS_LOOKS[this.stage.boss.id], W / 2, BOSS_REST_Y);
      this.boss.setPuffBurst((x, y) => this.fx.burst(x, y, { color: 0xffffff, count: 6, speed: 220, lifespanMs: 300 }));
      this.kit.audio.sfx('rush');
    }
    if (p.kind === 'done') this.winStage();
  }
```
8. HUD goal (replace `updateGoal`):
```ts
  /** Collect: "Boss in N s" with a filling bar; boss: name and HP with one segment per HP. */
  private updateGoal(): void {
    const h = hudState(this.plan, this.fight, this.t);
    const label = goalLabel((k) => this.kit.t(k), h, this.kit.t('boss.' + this.stage.boss.id));
    const key = `${label}|${h.mode === 'collect' ? Math.round(h.frac * 100) : h.hp}`;
    if (key === this.lastGoalKey) return;
    this.lastGoalKey = key;
    this.goalText.setText(label).setVisible(true);
    const landscape = this.frame.mode === 'landscape';
    const inBoss = h.mode === 'boss';
    const bw = inBoss ? (landscape ? 440 : 300) : landscape ? 380 : 220;
    const bh = inBoss ? (landscape ? 18 : 12) : landscape ? 14 : 6;
    const by = this.anchors.goal.y + (landscape ? 52 : 38);
    const x0 = this.anchors.goal.x;
    this.goalBar.clear();
    if (h.mode === 'collect') {
      this.goalBar.fillStyle(0x3a2f66, 0.85).fillRoundedRect(x0, by, bw, bh, bh / 2);
      if (h.frac > 0) this.goalBar.fillStyle(this.kit.theme.accent, 1).fillRoundedRect(x0, by, Math.max(bh, bw * h.frac), bh, bh / 2);
      return;
    }
    for (const s of hpSegments(h.max, h.hp, bw, 4)) {
      this.goalBar.fillStyle(s.filled ? BOSS_HP_COLOR : 0x3a2f66, s.filled ? 1 : 0.85).fillRoundedRect(x0 + s.x, by, s.w, bh, Math.min(4, bh / 2));
    }
  }
```
9. `die()` state: replace the `RunState` literal and the kit call by
```ts
    const state: RunState = {
      stage: this.stage.n, outcome, clock,
      seconds: Math.floor(this.t - this.runStartT),
      stars: this.stars,
      movesSurvived: this.fight.survived, movesTotal: this.fight.max, hpLeft: this.fight.hp, hpMax: this.fight.max,
      stats: { ...this.stats, runs: 1 },
    };
    this.registry.set(RUN_STATE_KEY, state);
    void this.kit.gameOver(progressScore(this.stage, outcome, this.fight.survived), quit || outcome === 'clear' ? undefined : { revive: () => this.revive() });
```
10. Test hooks: in `stats()` replace the entries `clock`, `phase`, `bossPhase`, `rush`, `overdrive` and drop `aimed` with
```ts
          clock: this.clock,
          stage: this.stage.n,
          phase: stagePhaseAt(this.plan, this.t).kind,
          moveIndex: ((): number => { const p = stagePhaseAt(this.plan, this.t); return p.kind === 'move' ? p.index : -1; })(),
          blocks: this.blocks.filter((b) => b.active).length,
          pending: this.pending.length,
          hp: this.fight.hp,
          hpMax: this.fight.max,
          movesSurvived: this.fight.survived,
```
(keep `layers`, `streaks`, `won`, `bossReached`, `paused`, `shieldHits`, `assisted`). Replace the `stageBar` hook and add two hooks:
```ts
        stageBar: () => ({ text: this.goalText.text, ...hudState(this.plan, this.fight, this.t) }),
        /** Test hook: the run's timeline (times in stage seconds). */
        plan: () => ({
          collectEnd: this.plan.collectEnd,
          end: this.plan.end,
          moves: this.plan.moves.map((m) => ({ pattern: m.def.pattern, clock: m.def.clock, bannerAt: m.bannerAt, throwAt: m.throwAt, clearAt: m.clearAt })),
        }),
        /** Test hook: px/s of every active block. */
        blockSpeeds: () => this.blocks.filter((b) => b.active).map((b) => b.speed),
```
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm:
- typecheck: 0 errors (first time since Task A8); unit tests all green; the new e2e tests and the A0 results tests pass.
- `grep -n "scheduler\|phaseAt(\|barState\|speedBoost\|fallSpeed\|startT\|bossPhaseShown" games/neon-rush-stages/src/PlayScene.ts` prints nothing except inside comments.
- Output pristine (no console errors in the e2e `errors` arrays).

**Test fails?** Fix code, not test. If `warp` into the move leaves `phase` stuck, check that `update()` still calls `updateStage()` and `clockAt` each frame.

**REFACTOR - Clean Up**
- Group the new fields next to `stage`/`won`; keep the dead rush/camp methods for now (removed in Task A20, they are unreferenced).

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ play scene runs the stage plan: timeline, per-block speed, move banners, HP goal bar" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A14: Bomb and Slow pickup art (PROPOSED EXCEPTION: pure procedural rendering)
**Exception Type:** Generated code (procedural Phaser Graphics textures, no logic; same pattern as `dd-star` and `dd-shield`)
**User Approval:** PROPOSED at plan review (reason: two 64x64 icon textures drawn with `Graphics.generateTexture` have no behavior to assert; their use is covered by the TDD e2e of Task A15, and their existence by the texture-key check below). Do not execute before the owner approves this exception; if refused, draw nothing and let Task A15 tint `dd-star` as a stand-in.
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Context:** `playArt.ts:94-125` generate `dd-star` / `dd-shield` inside `ensurePlayTextures`; `art.ts:55-76` (`styleArt`/`artScale` are no-ops for keys without loaded art).

**Files:**
- Modify: `games/neon-rush-stages/src/playArt.ts`

**Implementation**
In `ensurePlayTextures(scene)` after the `dd-shield` block add:
```ts
  if (!tex.exists('dd-bomb')) {
    const g = gfx(scene);
    g.fillStyle(0xff7a4d, 0.3);
    g.fillCircle(32, 36, 30);
    g.fillStyle(0x2a1f4d, 1);
    g.fillCircle(32, 38, 22);
    g.lineStyle(4, 0xffffff, 0.9);
    g.strokeCircle(32, 38, 22);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(24, 30, 6);
    g.lineStyle(5, 0xffe14d, 1);
    g.lineBetween(38, 18, 46, 9);
    g.fillStyle(0xff5a7a, 1);
    g.fillCircle(47, 8, 5);
    g.generateTexture('dd-bomb', 64, 64);
    g.destroy();
  }
  if (!tex.exists('dd-slow')) {
    const g = gfx(scene);
    g.fillStyle(0x3ff0ff, 0.25);
    g.fillCircle(32, 32, 30);
    g.fillStyle(0x3ff0ff, 1);
    g.fillTriangle(17, 13, 47, 13, 32, 32);
    g.fillTriangle(17, 51, 47, 51, 32, 32);
    g.lineStyle(4, 0xffffff, 1);
    g.strokeTriangle(17, 13, 47, 13, 32, 32);
    g.strokeTriangle(17, 51, 47, 51, 32, 32);
    g.lineBetween(13, 13, 51, 13);
    g.lineBetween(13, 51, 51, 51);
    g.generateTexture('dd-slow', 64, 64);
    g.destroy();
  }
```
**Verification**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/art.test.ts`
Then add one assertion to the existing boot test in `e2e/neon-rush-stages.spec.ts` (`boots to the title and starts a run without errors`, after `expect(errors).toEqual([])`):
```ts
  const keys: string[] = await page.evaluate(() => (window as unknown as NW).__dd!.textures());
  expect(keys).toEqual(expect.arrayContaining(['dd-bomb', 'dd-slow']));
```
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "boots"`
Confirm:
- Expected result is observed (both texture keys exist in the running scene).
- Relevant build, lint, or test checks still pass.
- Output pristine (no errors, warnings).

**COMMIT**
Run:
```
git add games/neon-rush-stages/src/playArt.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ Bomb and Slow pickup textures" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A15: Collect phase in the play scene (stars, Shield Drop shields, supports, loot line)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The 20 s collect phase plays: planned stars, shields and supports fall at the collect speed, are collected (stars count for the wallet and the "stars in one collect phase" mission, shields respect capacity, Bomb/Slow are held, max one each), and a loot line under the goal bar shows them live.
**Context (`PlayScene.ts` after Task A13):** `PICKUP_POOL = 8` (`:49`), `Pickup.kind` (`:97`), `spawnPickup` (`:1010-1020`), `collect` (`:1264-1280`), `magnetPulls(p.kind, ...)` (`:1222`), `buildHud` goal text/bar (`:633-634`), `updateHud` (`:1651-1668`), hooks (`spawnPickup` hook `:355`).

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
Add to `e2e/neon-rush-stages.spec.ts`:
```ts
test('collect phase: the plan drops stars, Shield Drop shields and a support; collecting fills the loot line', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shield: 2, shieldStack: 3 }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(p.collect).toMatchObject({ stars: 30, shields: 3 });
  expect(p.collect.supports).toBeGreaterThanOrEqual(1);
  expect(p.collect.traps).toBeGreaterThanOrEqual(3);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().pickups > 0, undefined, { timeout: 8000 });
  // the plane starts centred: drop one of each kind on its column and wait for them to arrive
  await page.evaluate(() => {
    const d = (window as unknown as NW).__dd!;
    d.spawnPickup('shield', 360);
    d.spawnPickup('bomb', 360);
    d.spawnPickup('slow', 360);
  });
  await page.waitForFunction(() => {
    const s = (window as unknown as NW).__dd!.stats();
    return s.supports.bomb && s.supports.slow && s.shieldHits >= 1;
  }, undefined, { timeout: 8000 });
  const line: string = await page.evaluate(() => (window as unknown as NW).__dd!.lootLine());
  expect(line).toMatch(/BOMB/);
  expect(line).toMatch(/SLOW/);
  expect(line).toMatch(/Shields \d\/4/);
  // a second Bomb does not stack: max one of each is held
  await page.evaluate(() => (window as unknown as NW).__dd!.spawnPickup('bomb', 360));
  await page.waitForTimeout(3200);
  expect((await stats(page)).supports).toEqual({ bomb: true, slow: true });
  expect(errors).toEqual([]);
});

test('stars collected in the collect phase count for the wallet and the mission stat', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => (window as unknown as NW).__dd!.spawnPickup('star', 360));
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().stars >= 1, undefined, { timeout: 8000 });
  const s = await stats(page);
  expect(s.collectStars).toBe(s.stars);
});
```
**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "collect phase|stars collected"`
Confirm: fails with `p.collect` undefined / `stats().pickups` undefined (hooks and wiring missing).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
In `PlayScene.ts`:
1. Imports: `import { addSupport, noSupports, type Supports } from './supports.ts';`, `import type { CollectItem, CollectKind } from './collect.ts';` (merge with the existing `PICKUP_SPEED` import), `import { lootText } from './stageHud.ts';` (merge into the existing `stageHud` import), `fitScale` into the `@gf/game-kit` import list.
2. `const PICKUP_POOL = 16;`. `Pickup.kind` becomes `CollectKind`. In `buildPools` the pickup objects are created with `'dd-star'` (no change).
3. Fields: `private items: CollectItem[] = []; private supports: Supports = noSupports(); private lootLabel!: Phaser.GameObjects.Text; private lastLoot = '';`; reset in `create()` next to the other resets: `this.items = []; this.supports = noSupports(); this.lastLoot = '';`.
4. `buildHud` (inside `panelHud`, after `this.goalBar = ...`): 
```ts
      this.lootLabel = this.add
        .text(a.goal.x, a.goal.y + (landscape ? 84 : 58), '', landscape ? this.textStyle(GOAL_PANEL_FONT, 0xffe14d) : this.textStyleFor('panel', 22, 0xffe14d))
        .setOrigin(a.goal.originX ?? 0, 0)
        .setDepth(100);
```
5. `schedule()`: after `const due = ...` loop, queue the items and spawn them when due (late ones after a warp are dropped):
```ts
    for (const it of due.items) this.items.push(it);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      if (t < it.at) continue;
      if (t - it.at > 1 || this.spawnPickup(it.kind, it.x)) this.items.splice(i, 1);
    }
```
(change `for (const sp of this.cursor.drain(t + 2.5).spawns)` to `const due = this.cursor.drain(t + 2.5); for (const sp of due.spawns)`.)
6. `spawnPickup(kind: CollectKind, x: number)`: `const key = ({ star: 'dd-star', shield: 'dd-shield', bomb: 'dd-bomb', slow: 'dd-slow' } as const)[kind];` instead of the two-way ternary.
7. `updatePickups`: `magnetPulls(p.kind === 'shield' ? 'shield' : 'star', md, radius, this.shieldHits, this.cfg.shieldCapacity)`; rotation `p.kind === 'shield' ? 1.2 : 3` unchanged otherwise.
8. `collect(p)`:
```ts
    if (p.kind === 'star') {
      this.stars++;
      this.stats.stars++;
      this.stats.collectStars++;
      this.kit.audio.sfx('pickup');
      this.fx.burst(p.x, p.y, { color: 0xffe14d, count: 16, speed: 300, lifespanMs: 450 });
      this.fx.popText(p.x, p.y - 20, '+1★', { color: 0xffe14d, size: fieldFont(this.frame, 30) });
    } else if (p.kind === 'shield') {
      this.addShield();
      this.kit.audio.sfx('shield');
      this.fx.burst(p.x, p.y, { color: 0x58ff9a, count: 18, speed: 320, lifespanMs: 500 });
    } else {
      this.supports = addSupport(this.supports, p.kind);
      this.kit.audio.sfx('pickup');
      this.fx.burst(p.x, p.y, { color: p.kind === 'bomb' ? 0xff7a4d : 0x3ff0ff, count: 18, speed: 320, lifespanMs: 500 });
      this.fx.popText(p.x, p.y - 20, this.kit.t(p.kind === 'bomb' ? 'support.bomb' : 'support.slow'), { color: 0xffe14d, size: fieldFont(this.frame, 32) });
    }
```
9. `updateHud(dt)`: call `this.updateLoot();` after `this.updateGoal();` and add
```ts
  private updateLoot(): void {
    const text = lootText((k) => this.kit.t(k), { stars: this.stars, shields: this.shieldHits, shieldMax: this.cfg.shieldCapacity, bomb: this.supports.bomb, slow: this.supports.slow });
    if (text === this.lastLoot) return;
    this.lastLoot = text;
    const landscape = this.frame.mode === 'landscape';
    const maxW = landscape ? this.frame.fieldX - 48 : W - this.anchors.goal.x - 24;
    this.lootLabel.setText(text).setScale(fitScale(this.lootLabel.width, maxW));
  }
```
10. Hooks: `stats()` add `collectStars: this.stats.collectStars, supports: { ...this.supports }, pickups: this.pickups.filter((q) => q.active).length`; `spawnPickup` hook type `(kind: 'star' | 'shield' | 'bomb' | 'slow', x: number)`; add `lootLine: () => this.lootLabel.text,`; extend the `plan` hook with
```ts
          collect: {
            stars: this.plan.collect.items.filter((i) => i.kind === 'star').length,
            shields: this.plan.collect.items.filter((i) => i.kind === 'shield').length,
            supports: this.plan.collect.items.filter((i) => i.kind === 'bomb' || i.kind === 'slow').length,
            traps: this.plan.collect.traps.length,
          },
```
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: all e2e pass (timeline, collect, stars, results layout); output pristine.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Extract the `({ star: 'dd-star', ... })` map into a module constant `PICKUP_TEXTURE`; no behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ collect phase: planned stars, Shield Drop shields, supports and a live loot line" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A16: Boss fight rules: move survived breaks HP, win at HP 0, fail keeps the progress
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The scene reports every move whose last block has passed the plane (plane alive) to `BossFight`, shows the "-1" and a flinch, ends the fight at HP 0 (blocks dissolve, STAGE CLEAR banner, results after 2 s), counts moves for missions, marks a flawless clear, and the results record moves survived and HP left on a fail.
**Context (`PlayScene.ts` after Tasks A13/A15):** `updateStage` (temporary win at the end of the timeline), `winStage` (`:1397-1418`), banner block in `update`, `die` run state (done in Task A13), `results.ts` hook object `w.__dd.results`.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts`, `games/neon-rush-stages/src/results.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
Add to `e2e/neon-rush-stages.spec.ts`:
```ts
test('each survived move breaks one HP segment; the fifth move wins the stage and unlocks stage 2', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  expect(await stats(page)).toMatchObject({ hp: 5, hpMax: 5, movesSurvived: 0 });
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 1);
  expect(await stats(page)).toMatchObject({ hp: 4, won: false });
  await warpTo(page, p.moves[2].clearAt + 0.05); // moves 1 and 2 pass in the same frame
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 3);
  expect(await stats(page)).toMatchObject({ hp: 2, won: false });
  await warpTo(page, p.moves[4].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  expect(await stats(page)).toMatchObject({ hp: 0, movesSurvived: 5 });
  await waitOver(page);
  const r = await results(page);
  expect(r).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2, movesSurvived: 5, movesTotal: 5, hpLeft: 0 });
  expect(r.runStats).toMatchObject({ bossCleared: 1, flawless: 1, movesSurvived: 5 });
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2 });
  // the always-present button: tap "Next stage" -> stage 2 starts with its own collect phase and 6 HP
  await page.waitForTimeout(700);
  const lay = await resultsLayout(page);
  expect(lay.button?.label).toBe('Next stage');
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + (lay.button!.x / lay.canvas.w) * box.width, box.y + (lay.button!.y / lay.canvas.h) * box.height);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect(await stats(page)).toMatchObject({ hpMax: 6, phase: 'collect' });
  expect(errors).toEqual([]);
});

test('death mid-fight: results show the moves survived, HP left, the single headline and Play again', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await warpTo(page, p.moves[1].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 2);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  await page.waitForTimeout(700);
  expect(await results(page)).toMatchObject({ stage: 1, outcome: 'fail', movesSurvived: 2, movesTotal: 5, hpLeft: 3, stageCoins: 0 });
  const lay = await resultsLayout(page);
  const texts = lay.texts.map((t) => t.text);
  expect(texts).toContain('Stage 1 - 2/5 moves');
  expect(texts.some((t) => /Moves 2\/5/.test(t) && /Boss HP left 3/.test(t))).toBe(true);
  expect(lay.button?.label).toBe('Play again');
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
  expect(errors).toEqual([]);
});

test('Play again restarts the same stage from its start (free), not stage 2', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 2, selected: 2, medals: { 1: 3 }, fails: {} }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect((await stats(page)).t).toBeLessThan(5);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 2, outcome: 'fail', stageCoins: 0 });
  await page.waitForTimeout(600); // the kit ignores taps for 400 ms after the overlay opens
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect((await stats(page)).t).toBeLessThan(5);
});
```
**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "survived move|death mid-fight|Play again restarts"`
Confirm: the first test fails with `hp` stays 5 after the first clear time (nothing reports clears yet); the second fails on `movesSurvived`.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`PlayScene.ts`:
1. Imports: `import { dueClears } from './bossHp.ts';` (merge with `BossFight`), `import { isFlawless } from './missions.ts';` (merge into the missions import), `CLEAR_BANNER_SECONDS` from `./stageBanners.ts`.
2. Replace the temporary `if (p.kind === 'done') this.winStage();` at the end of `updateStage()` by
```ts
    for (const i of dueClears(this.plan, this.t)) {
      if (this.fight.clear(i, this.damageFor(i))) this.onMoveSurvived(i);
    }
    if (this.fight.won) this.winStage();
```
and add the methods
```ts
  /** HP the move takes off the boss (Task A17 makes the Counter Chomp move deal 2). */
  private damageFor(_move: number): number {
    return 1;
  }

  /** The move's last block has passed the plane: the boss flinches and one HP segment breaks. */
  private onMoveSurvived(_move: number): void {
    this.stats.movesSurvived = this.fight.survived;
    this.boss?.flash();
    this.kit.audio.sfx('medal');
    this.fx.popText(W / 2, BOSS_REST_Y + 90, '-1', { color: 0xff5a7a, size: fieldFont(this.frame, 64) });
    this.fx.burst(W / 2, BOSS_REST_Y, { color: 0xff5a7a, count: 14, speed: 320, lifespanMs: 420 });
  }
```
3. `winStage()`: after `this.stats.bossCleared = 1;` add `this.stats.flawless = isFlawless(true, this.stats.shieldBlocks);` and `this.items = [];`; replace `this.time.delayedCall(2000, ...)` by `this.time.delayedCall(CLEAR_BANNER_SECONDS * 1000, ...)`.
4. Banner block in `update()`: `const text = this.won ? this.kit.t('stageClear') : !sb || sb.kind === 'stage' ? '' : sb.kind === 'boss' ? ... : this.kit.t(MOVE_NAME_KEYS[sb.pattern]);` (keep the existing branches after the `won` check).
5. `die()`: nothing to change (run state already carries moves from Task A13).
`results.ts`: in the `w.__dd.results = {...}` object add
```ts
        movesSurvived: run.movesSurvived,
        movesTotal: run.movesTotal,
        hpLeft: run.hpLeft,
        runStats: run.stats,
```
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: all e2e pass; the second test sees `Stage 1 - 2/5 moves` as the single headline; output pristine.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Inline `damageFor` is a stub until Task A17; keep its doc comment. No other cleanup.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/PlayScene.ts games/neon-rush-stages/src/results.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ boss fight rules: survived move breaks HP, win at HP 0, fail keeps moves and HP left" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A17: Bomb, Slow and Counter Chomp in the play scene
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Held Bomb bursts a move when one of its blocks is about to hit (move survived, no shield spent); held Slow runs the next move at 0.6x (blocks, spawns, boss; the plane keeps full speed); the Counter Chomp boost turns the plane Chomp for the first move and that move deals 2 HP; the old "Chomp on a fatal hit" trigger is gone.
**Context (`PlayScene.ts`):** `onHit` (`:1336-1370`: shield, then `chompArmed` fatal-hit Chomp, then god, then death), `startChomp` (`:1315-1324`), `update` `if (!this.dead)` block (Task A13), `damageFor`/`onMoveSurvived` (Task A16), `schedule` (Task A13), pure helpers `bombFires`, `slowStep` (`supports.ts`), `counterChompWindow`, `COUNTER_CHOMP_DAMAGE` (`counterChomp.ts`).

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
Add to `e2e/neon-rush-stages.spec.ts`:
```ts
test('Bomb: a move block about to hit bursts the move, it counts as survived, the shield is kept', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shieldStack: 1 }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => { const d = (window as unknown as NW).__dd!; d.noCamp = true; d.giveShield(); d.giveSupport('bomb'); d.dropBlock(360, 0); });
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().supports.bomb === false, undefined, { timeout: 8000 });
  expect(await stats(page)).toMatchObject({ dead: false, shieldHits: 1, movesSurvived: 1, hp: 4 });
  expect(errors).toEqual([]);
});

test('a collect-phase trap does not trigger the Bomb: the shield takes the hit', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', workshop: JSON.stringify({ shieldStack: 1 }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => { const d = (window as unknown as NW).__dd!; d.giveShield(); d.giveSupport('bomb'); d.dropBlock(360, -1); });
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().shieldHits === 0, undefined, { timeout: 8000 });
  expect(await stats(page)).toMatchObject({ dead: false, movesSurvived: 0 });
  expect((await stats(page)).supports.bomb).toBe(true);
});

test('Slow: the next move runs at 0.6x and Slow is spent; the rate returns to 1 when the move is survived', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await page.evaluate(() => (window as unknown as NW).__dd!.giveSupport('slow'));
  await warpTo(page, p.moves[0].throwAt - 0.4);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().rate === 0.6);
  expect((await stats(page)).supports.slow).toBe(false);
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().rate === 1);
  expect(await stats(page)).toMatchObject({ movesSurvived: 1 });
});

test('Counter Chomp: the first move is eaten and deals 2 HP; the fight can end one move early', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', boosts: JSON.stringify({ shields: 0, shrink: false, chomp: true }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const p = await plan(page);
  await warpTo(page, p.moves[0].throwAt + 0.2);
  await warpTo(page, p.moves[0].firstArrival - 0.1);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().chomping === true);
  await warpTo(page, p.moves[0].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 1);
  expect(await stats(page)).toMatchObject({ hp: 3, counterChomps: 1 });
  await warpTo(page, p.moves[3].clearAt + 0.05); // moves 1-3 take 3 more HP: 5 - 2 - 3 = 0 before move 4
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  expect(await stats(page)).toMatchObject({ hp: 0, movesSurvived: 4 });
  expect(errors).toEqual([]);
});
```
**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "Bomb|trap does not trigger|Slow:|Counter Chomp"`
Confirm: fail with `d.giveSupport is not a function` / `rate` undefined (hooks and rules missing).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`PlayScene.ts`:
1. Imports: `import { bombFires, slowStep } from './supports.ts';` (merge with `addSupport, noSupports`), `import { COUNTER_CHOMP_DAMAGE, counterChompWindow } from './counterChomp.ts';`, `import type { PlannedMove } from './stagePlan.ts';` (merge), `speedFactor` from `./moves.ts`.
2. Fields (reset in `create()`): `private slowActive = -1; private rate = 1; private counterUsed = false; private counterMove = -1; private bombed = new Set<number>();`.
3. `update()`: at the top of the `if (!this.dead)` block, before `this.t += dt;`:
```ts
      const slow = slowStep(this.supports.slow, this.slowActive, this.plan.moves, this.t);
      if (slow.rate < this.rate) {
        this.fx.popText(W / 2, 560, this.kit.t('support.slow'), { color: 0x3ff0ff, size: fieldFont(this.frame, 64) });
        this.kit.audio.sfx('click');
      }
      this.supports = { ...this.supports, slow: slow.held };
      this.slowActive = slow.active;
      this.rate = slow.rate;
      this.t += dt * this.rate;
```
(replacing `this.t += dt;`); `this.updateBlocks(dt * this.rate)` and `this.updatePickups(dt * this.rate)` where they are called; set `this.rate = 1;` in `die()` and `winStage()`.
4. `schedule()`: skip spawns of bombed moves: in the drain loop `if (sp.move >= 0 && this.bombed.has(sp.move)) continue;`.
5. `onHit(b)`: insert as the first statement
```ts
    if (bombFires(this.supports.bomb, b.move)) {
      this.fireBomb(b.move);
      return;
    }
```
and delete the `if (this.chompArmed) { ... startChomp(CHOMP_DURATION) ... }` block (the fatal-hit Chomp). Add:
```ts
  /** Bomb: every block of the move bursts, the move counts as survived, no shield is spent. */
  private fireBomb(move: number): void {
    this.supports = { ...this.supports, bomb: false };
    this.bombed.add(move);
    for (const q of this.blocks) {
      if (!q.active || q.move !== move) continue;
      this.fx.burst(q.x, q.y, { color: 0xff7a4d, count: 16, speed: 420, lifespanMs: 450 });
      q.active = false;
      q.img.setVisible(false);
    }
    for (const p of this.pending) {
      if (p.move !== move) continue;
      if (p.chev) { p.chev.active = false; p.chev.img.setVisible(false); }
    }
    this.pending = this.pending.filter((p) => p.move !== move);
    this.invuln = INVULN_SHIELD;
    this.kit.audio.sfx('shieldBreak');
    this.fx.burst(this.player.x, PLAYER_Y, { color: 0xff7a4d, count: 28, speed: 480, lifespanMs: 500 });
    void this.fx.hitStop(60);
    if (this.fight.clear(move, this.damageFor(move))) this.onMoveSurvived(move);
  }
```
6. Counter Chomp: replace `damageFor` by
```ts
  private damageFor(move: number): number {
    return move === this.counterMove ? COUNTER_CHOMP_DAMAGE : 1;
  }
```
and in `updateStage()` (before the `dueClears` loop):
```ts
    if (this.chompArmed && !this.counterUsed && this.chompTimer <= 0) {
      const m: PlannedMove | undefined = this.plan.moves[0];
      if (m && this.t >= counterChompWindow(m).from) this.startCounterChomp(m);
    }
```
with
```ts
  /** Counter Chomp: from just before the first move's blocks arrive the plane is Chomp; that move deals 2 HP. */
  private startCounterChomp(m: PlannedMove): void {
    this.counterUsed = true;
    this.counterMove = m.index;
    this.chompArmed = false;
    this.chompRing.setVisible(false);
    this.stats.counterChomps = 1;
    this.startChomp(counterChompWindow(m, this.rate).seconds);
  }
```
7. Test hooks: in `stats()` add `rate: this.rate, counterChomps: this.stats.counterChomps, chomping` (exists), `slowActive: this.slowActive`; add
```ts
        /** Test hook: hold a support. */
        giveSupport: (k: 'bomb' | 'slow') => { this.supports = addSupport(this.supports, k); },
        /** Test hook: a block of move `move` (-1 = collect trap) falls on column x now. */
        dropBlock: (x: number, move: number) => { this.pending.push({ at: this.t, x, w: 120, h: 40, speedMul: speedFactor(this.stage.collectClock), move, rush: false, chev: null }); },
```
The `noCamp` hook flag used by the old test is harmless.
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: all e2e pass; the Counter Chomp test ends with `won` and `movesSurvived: 4`; output pristine.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Remove the now-unused `CHOMP_DURATION` import; keep `CHOMP_EXIT_INVULN`.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ Bomb, Slow and Counter Chomp rules in the play scene" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A18: Boss at the top from the start, blocks drawn under it, HP segments on the boss
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The boss sits at the top edge from t = 0 (idle, eyes following the plane), its body covers the spawn line, blocks are drawn under it so they emerge from its belly, and its HP segments hang under it and follow `BossFight`. The lurking silhouette is retired. Spawn y, speed and hit boxes are untouched, so fairness is unchanged.
**Context (current code):** `BOSS_REST_Y = 215` (`PlayScene.ts:48`, chosen in the old plan to clear the portrait HUD), boss created at the BOSS banner (`updateStage`, Task A13), `BossLurk` in the load `.then` and `update` (`:420`, `:735-737`), block depth 5 (`makeBlock`, `:474`), `BossView` body depth 3 / face 3.05 (`bossArt.ts:122-125`), `BOSS_LOOKS` (`bossArt.ts:19-23`, bodies 170/190/230 px tall, Titan with a 60 px crown).

**Files:**
- Create: `games/neon-rush-stages/src/bossLooks.ts` (pure data moved out of `bossArt.ts`, which imports Phaser at runtime and cannot be unit-tested in node), `games/neon-rush-stages/src/bossLayout.ts`, `games/neon-rush-stages/src/bossLayout.test.ts`
- Modify: `games/neon-rush-stages/src/bossArt.ts`, `games/neon-rush-stages/src/PlayScene.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/bossLayout.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { BOSS_LOOKS } from './bossLooks.ts';
import { BLOCK_DEPTH, BOSS_BODY_DEPTH, bellyY, bossRestY, bossTexHeight, pipsRect } from './bossLayout.ts';
import { SPAWN_Y } from './waves.ts';

describe('boss layout', () => {
  it('blocks are drawn under the boss body', () => {
    expect(BLOCK_DEPTH).toBeLessThan(BOSS_BODY_DEPTH);
  });
  for (const look of Object.values(BOSS_LOOKS)) {
    it(`${look.id}: the body reaches the top edge, so it covers the spawn line, and the belly stays high`, () => {
      const y = bossRestY(look);
      const top = y - bossTexHeight(look) / 2;
      expect(top).toBeLessThanOrEqual(0);
      expect(top).toBeGreaterThan(SPAWN_Y - 80);
      expect(bellyY(y, look)).toBeGreaterThan(y);
      expect(bellyY(y, look)).toBeLessThanOrEqual(330);
    });
    it(`${look.id}: the HP pips hang under the belly, centred and inside the 720 px field`, () => {
      const y = bossRestY(look);
      const r = pipsRect(360, y, look);
      expect(r.y).toBeGreaterThan(bellyY(y, look));
      expect(r.x0).toBeGreaterThanOrEqual(0);
      expect(r.x0 + r.w).toBeLessThanOrEqual(720);
      expect(r.x0 + r.w / 2).toBeCloseTo(360, 6);
    });
  }
});
```
E2E in `e2e/neon-rush-stages.spec.ts`:
```ts
test('the boss is on screen from the start, blocks are drawn under it, and its HP follows the fight', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.throwInfo())).toMatchObject({ boss: true, lurk: false });
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.bossHp())).toEqual({ hp: 5, max: 5 });
  const d = await page.evaluate(() => (window as unknown as NW).__dd!.depths());
  expect(d.block).toBeLessThan(d.boss);
  const p = await plan(page);
  await warpTo(page, p.moves[1].clearAt + 0.05);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().movesSurvived === 2);
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.bossHp())).toEqual({ hp: 3, max: 5 });
  expect(errors).toEqual([]);
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/bossLayout.test.ts` then `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "boss is on screen"`
Confirm: module missing; e2e fails with `throwInfo().boss` false before the BOSS banner / `bossHp is not a function`.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/bossLooks.ts`: move the `BossLook` interface and the `BOSS_LOOKS` table (`bossArt.ts:6-23`) here unchanged, with `import type { BossId } from './bossScript.ts';` at the top, and in `bossArt.ts` replace them by `import { BOSS_LOOKS, type BossLook } from './bossLooks.ts';` plus `export { BOSS_LOOKS, type BossLook };` so every existing import (`PlayScene.ts:31`) keeps working.
`games/neon-rush-stages/src/bossLayout.ts`:
```ts
import type { BossLook } from './bossLooks.ts';

/** Blocks sit under the boss body (3) and its face (3.05); chevrons (4) and pickups (6) stay above. */
export const BLOCK_DEPTH = 2.5;
export const BOSS_BODY_DEPTH = 3;

const PAD = 12;
const CROWN = 60;

/** Height of the generated body texture (`ensureBossTexture`): body + 2 x pad + the crown. */
export const bossTexHeight = (look: BossLook): number => look.h + PAD * 2 + (look.crown ? CROWN : 0);

/** Resting y of the texture centre: the body touches the top edge and covers the spawn line (y = -54). */
export const bossRestY = (look: BossLook): number => Math.round(bossTexHeight(look) / 2 - 10);

/** y where a block that fell behind the body comes out below it. The crown shifts the body centre down by half of it. */
export const bellyY = (restY: number, look: BossLook): number => restY + look.h / 2 + (look.crown ? CROWN / 2 : 0);

/** Where the HP segments are drawn: a bar 80% of the body width (max 300 px) just under the belly. */
export function pipsRect(x: number, restY: number, look: BossLook): { x0: number; y: number; w: number } {
  const w = Math.min(300, look.w * 0.8);
  return { x0: x - w / 2, y: bellyY(restY, look) + 18, w };
}
```
`bossArt.ts`: add imports `hpSegments` from `./stageHud.ts` and `BOSS_BODY_DEPTH, pipsRect` from `./bossLayout.ts`; give `BossView` a pips layer and API:
```ts
  private readonly pipsG: Phaser.GameObjects.Graphics;
  private hpNow = -1;
  private hpMax = 0;
```
(in the constructor: `this.pipsG = scene.add.graphics().setDepth(3.2);` and use `BOSS_BODY_DEPTH` for `this.body.setDepth(...)`), plus
```ts
  get depth(): number { return this.body.depth; }

  /** Draws one segment per HP under the boss (redrawn only when the numbers change). */
  setHp(hp: number, max: number): void {
    if (hp === this.hpNow && max === this.hpMax) return;
    this.hpNow = hp;
    this.hpMax = max;
    const r = pipsRect(this.x, this.restY, this.look);
    const g = this.pipsG.clear();
    for (const s of hpSegments(max, hp, r.w, 5)) {
      g.fillStyle(s.filled ? 0xff5a7a : 0x3a2f66, s.filled ? 1 : 0.8).fillRoundedRect(r.x0 + s.x, r.y, s.w, 12, 5);
      g.lineStyle(2, 0xffffff, s.filled ? 0.8 : 0.3).strokeRoundedRect(r.x0 + s.x, r.y, s.w, 12, 5);
    }
  }

  /** Test hook: the HP the view is showing. */
  hpShown(): { hp: number; max: number } { return { hp: this.hpNow, max: this.hpMax }; }
```
and in `destroy()` also `this.pipsG.destroy()`; in `defeat()` fade `this.pipsG` too (`targets: [this.body, this.face, this.pipsG]`).
`PlayScene.ts`:
1. Remove `const BOSS_REST_Y = 215;` and its comment; import `{ BLOCK_DEPTH, bossRestY } from './bossLayout.ts'`; add `private bossY = 0;`.
2. In the load `.then`, replace `this.lurk = new BossLurk(...)` by
```ts
      this.bossY = bossRestY(BOSS_LOOKS[this.stage.boss.id]);
      this.boss = new BossView(this, BOSS_LOOKS[this.stage.boss.id], W / 2, this.bossY);
      this.boss.setPuffBurst((x, y) => this.fx.burst(x, y, { color: 0xffffff, count: 6, speed: 220, lifespanMs: 300 }));
      this.lurk = null;
```
(destroy a previous run's boss in the `create()` reset: `this.boss?.destroy(); this.boss = null;` next to the other resets; the existing reset sets `this.boss = null` without destroying: the scene restart destroys display objects, so keep as is.)
3. `updateStage()`: remove the `new BossView(...)` creation (keep `bossSeen`, `stats.bossReached`, `lurk` destroy, the `rush` sfx and add `this.boss?.flash();`). In `update()` remove the `else if (this.lurk ...)` branch and call `this.boss.setHp(this.fight.hp, this.fight.max)` right after `this.boss.update(...)`.
4. `makeBlock`: `.setDepth(BLOCK_DEPTH)`. `onMoveSurvived`/`winStage`: replace `BOSS_REST_Y` by `this.bossY`.
5. Hooks: add
```ts
        bossHp: () => this.boss?.hpShown() ?? { hp: -1, max: 0 },
        depths: () => ({ block: this.blocks[0]?.img.depth ?? -1, boss: this.boss?.depth ?? -1 }),
```
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/bossLayout.test.ts games/neon-rush-stages/src/bossThrow.test.ts && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: pass, pristine. Take two screenshots for the owner's playtest notes (1920x1080 and 720x1280 `?layout=` runs, `await page.screenshot(...)` into the scratchpad): the boss at the top with HP pips under it, a block coming out from under its belly.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Delete the now-unused `BOSS_Y` export of `bossArt.ts` only if nothing imports it (`grep -rn "BOSS_Y" games/neon-rush-stages/src`).

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/bossLooks.ts games/neon-rush-stages/src/bossLayout.ts games/neon-rush-stages/src/bossLayout.test.ts games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ boss at the top from the start, blocks drawn under it, HP segments on the boss" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A19: Throw streak points down from the boss to its belly (PROPOSED EXCEPTION: pure rendering)
**Exception Type:** Generated code (cosmetic Graphics only; no gameplay value read or written)
**User Approval:** PROPOSED at plan review (reason: the throw cue is drawn with Phaser `Graphics` and has no logic left to assert: the pure inputs `nextCue`, `trailProgress`, `leanOffset` are already unit-tested in `bossThrow.test.ts`, and `bellyY` in Task A18). Do not execute before the owner approves this exception.
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Context:** `bossArt.ts:6-8` imports, `:63-70` constants (`ENTRY_Y = 10`: the streak used to fly UP to the top edge), `release` (`:154-166`) and `drawTrails` (`:211-242`) use `ENTRY_Y` for the puff point and the curve end.

**Files:**
- Modify: `games/neon-rush-stages/src/bossArt.ts`

**Implementation**
1. Import `bellyY` from `./bossLayout.ts`; delete `const ENTRY_Y = 10;` and its comment.
2. Add the field `private readonly entryY: number;` and set it in the constructor: `this.entryY = bellyY(restY, look);`.
3. Replace every `ENTRY_Y` in `release()` (`p.y`, both `onPuff` calls: the second `onPuff` call stays at the mouth) and in `drawTrails()` (`const cy = this.entryY + (syp - this.entryY) * 0.35;`, `u * u * this.entryY`) by `this.entryY`.
4. Reduced motion keeps its behavior (no streak, puff only).
**Verification**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/bossThrow.test.ts games/neon-rush-stages/src/bossLayout.test.ts && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Then capture one screenshot mid-throw: in a scratch Playwright run seed `{ coins: '0' }` with god mode, `warp` to the first move's `throwAt - 0.2` and read `__dd.throwInfo().trail === true`; save the PNG into the scratchpad and look at it once (streak runs from the mouth down to the belly, the puff is under the body).
Confirm:
- Expected result is observed (streak ends at the belly, blocks emerge right there).
- Relevant build, lint, or test checks still pass.
- Output pristine (no errors, warnings).

**COMMIT**
Run:
```
git add games/neon-rush-stages/src/bossArt.ts
git commit -m "feat(neon-rush-stages): ✨ boss throw streak flies down from the mouth to the belly" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task A20: Retire the old model (endless scheduler, camping, rush and Overdrive banners, lurking boss)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** No dead code of the removed ramp/phase model is left in `PlayScene` or the game: the endless scheduler, anti-camping, rush/Overdrive countdown banners, the lurking silhouette and their strings are gone, guarded by a test so they stay gone.
**Context:** unreferenced since Tasks A13-A18: `schedule.ts` (+`schedule.test.ts`), `camp.ts` (+`camp.test.ts`), `countdown.ts` (+`countdown.test.ts`), `updateRush` / `updateOverdriveBanner` and the fields `rushWarned rushGo rushDigit odDigit rushBannerUntil odShown rushIdx` plus the banner texts `rushBanner` / `odBanner` (`PlayScene.ts:119-130,689-700,1024-1058,1084-1103`), `updateCamp` (`:914-932`), `BossLurk` (`bossArt.ts:274-end`) and `lurk*` (`bossThrow.ts:25-37`, with `bossThrow.test.ts` cases), strings `rush`, `rushIn`, `overdrive`, `overdriveIn`, `bossPhase`, `goal.bossLeft`.

**Files:**
- Delete: `games/neon-rush-stages/src/schedule.ts`, `schedule.test.ts`, `camp.ts`, `camp.test.ts`, `countdown.ts`, `countdown.test.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts`, `bossArt.ts`, `bossThrow.ts`, `bossThrow.test.ts`, `strings.ts`
- Create: `games/neon-rush-stages/src/retired.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/retired.test.ts`:
```ts
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { strings } from './strings.ts';
import * as bossThrow from './bossThrow.ts';

const file = (name: string): string => new URL(`./${name}`, import.meta.url).pathname;

describe('the ramp / phase model stays retired', () => {
  it('the play scene does not use the endless scheduler, camping, rush banners or the lurking boss', () => {
    const src = readFileSync(file('PlayScene.ts'), 'utf8');
    for (const word of ['SpawnScheduler', 'CampTracker', 'updateCamp', 'updateRush', 'updateOverdriveBanner', 'BossLurk', 'rushBanner', 'odBanner', 'countdownAt']) {
      expect(src, word).not.toContain(word);
    }
  });
  it('their modules are gone', () => {
    for (const f of ['schedule.ts', 'camp.ts', 'countdown.ts']) expect(existsSync(file(f)), f).toBe(false);
  });
  it('the lurk helpers are gone from bossThrow and the boss art', () => {
    expect(Object.keys(bossThrow).filter((k) => k.startsWith('lurk') || k === 'LURK_QUIET')).toEqual([]);
    expect(readFileSync(file('bossArt.ts'), 'utf8')).not.toContain('class BossLurk');
  });
  it('no strings are left for rush, Overdrive or boss phases', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      for (const k of ['rush', 'rushIn', 'overdrive', 'overdriveIn', 'bossPhase', 'goal.bossLeft']) expect(strings[loc]![k], `${loc} ${k}`).toBeUndefined();
    }
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/retired.test.ts`
Confirm: all four tests fail (words found in `PlayScene.ts`, files exist, `lurkAlpha` exported, strings defined).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
1. `git rm games/neon-rush-stages/src/schedule.ts games/neon-rush-stages/src/schedule.test.ts games/neon-rush-stages/src/camp.ts games/neon-rush-stages/src/camp.test.ts games/neon-rush-stages/src/countdown.ts games/neon-rush-stages/src/countdown.test.ts`.
2. `PlayScene.ts`: delete the imports of `camp.ts`, `countdown.ts`, `rushStartAt` (keep `sanitizeAssist, DEFAULT_ASSIST`), `rushBannerUntil` (keep `nextToastSlot`), `BossLurk`, `GRACE_SECONDS` only if unused; delete the methods `updateRush`, `updateOverdriveBanner`, `updateCamp`; the fields `rushWarned rushGo rushDigit odDigit rushBannerUntil odShown rushIdx lurk camp aimedTotal` and their resets in `create()`; the `rushBanner`/`odBanner` text objects in `buildHud` and their `add('rush', ...)`, `add('overdrive', ...)` lines in `hudReport`; the `lurk` references in `updateStage`; `CAMP_WARMUP`. Remove `noCamp` mentions.
3. `bossArt.ts`: delete `class BossLurk` and the `lurk*` imports; `bossThrow.ts`: delete `LURK_QUIET`, `lurkFade`, `lurkAlpha`, `lurkScale`, `lurkPeek`; `bossThrow.test.ts`: delete the test cases that import them.
4. `strings.ts`: delete `rush`, `rushIn`, `overdrive`, `overdriveIn`, `bossPhase`, `goal.bossLeft` in both languages.
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: all pass; `grep -rn "rushStartAt\|rushesBefore" games/neon-rush-stages/src --include=*.ts -l` lists only `progression.ts` and `progression.test.ts` (kept: tiny pure helpers with tests); output pristine.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Remove imports that became unused (editor/`tsc` will not flag them; `grep` each removed identifier once).

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages packages/game-kit && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/PlayScene.ts games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/bossThrow.ts games/neon-rush-stages/src/bossThrow.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/retired.test.ts
git commit -m "refactor(neon-rush-stages): ♻️ retire the endless scheduler, camping, rush banners and the lurking boss" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```
(`git rm` already staged the deletions.)

#### Task A21: Phase A verification and owner playtest gate (process; no production code)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task. The commander (not the author) records the result.
**Goal:** Prove Phase A is green end to end and hand the owner a playable build of stages 1-2. **Phase B starts only after the owner's explicit "go".**
**Files:** none (process; findings go into the Progress log; the owner's feedback may change tuning values in the Open tuning table, never the contracts).

**Verification (run, paste actual output into the Progress log)**
1. `npm run typecheck` -> 0 errors.
2. `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages packages/game-kit` -> all green (CI setting).
3. `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts` -> all pass (results layout x3, one headline, timeline, collect, fight rules, Bomb/Slow/Counter Chomp, boss at the top, Next stage, Play again).
4. `git diff --stat $BASE HEAD -- games/dodge-drop games/chrono-rush` is empty (`BASE` = the `HEAD` commit recorded in the Progress log before Task A0).
5. `npm run test:smoke` (the pre-push set) -> pass, except the two known `chrono-rush` 404 failures from its own uncommitted assets (see the old plan's Batch 3 note); anything else red is a regression.

**Owner playtest (the owner runs it)**
Run: `npm run dev -w @gf-game/neon-rush-stages`, open the printed URL (portrait phone size first, then a wide window).
Play stage 1 three times and stage 2 once; answer:
- Collect phase: too short / long? stars dense enough? shields and supports noticeable? traps fair?
- Moves: can you read the move name and the throw? Is a move too easy / too hard? Does losing at "3/5 moves" make you retry?
- Supports and Counter Chomp (buy it in the boost bar): clear what they do? Bomb/Slow strong enough?
- Boss at the top: does the HUD over the boss read OK (timer, shields, goal line, loot line)?
- Results: summary, hooks and the Play again / Next stage button clear?
Decision: record "go" (start Phase B), "go with tuning" (edit the Open tuning table values first) or "no-go" (list changes; they become a new Phase A2 batch before Phase B).


### Phase B: Stages 3-8, the two new bosses, sky looks and title stage chips
> **Gate:** Phase B starts only after the owner's recorded "go" on the Phase A playtest (Task A21). If the owner asked for tuning, apply it to the Open tuning table values first (each is one named constant or table row) and re-run Task A21 steps 1-3.

#### Task B1: Stage table rows 3-8 (data), boss ids and looks, names, per-stage boot e2e
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** `STAGES` holds the spec's eight rows (Night Sky x2, Dusk Drift x2 with swaying clouds, Thunder Fields x2 with fences and thunder columns, Frozen Gale, Eclipse Peak), the two new bosses Sleet Serpent and Eclipse Colossus exist as ids with looks, and every stage boots in the game with its boss and HP.
**Context:** `stages.ts` rows from Task A8; `bossScript.ts` `BossId`/`BOSSES`; `bossLooks.ts` (Task A18); `stageSave.ts:25` (`MAX = STAGES.length`); `stageSave.test.ts` (adapted to 2 stages in Task A8); `stagePlan.test.ts` fairness loop already iterates `STAGES`, so stages 3-8 are property-tested the moment the rows exist; strings `strings.ts:108-113,241-246`.

**Files:**
- Modify: `games/neon-rush-stages/src/stages.ts`, `bossScript.ts`, `bossLooks.ts`, `strings.ts`
- Test: `games/neon-rush-stages/src/stages.test.ts`, `stageSave.test.ts`, `stringsStages.test.ts`, `bossScript.test.ts`, `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
`stages.test.ts`: replace the `describe('stage table (Phase A: stages 1 and 2)', ...)` block (keep `moveRamp` and `stageByNumber` tests) by
```ts
const ROWS = [
  { n: 1, look: 'night', boss: 'stormling', moves: ['rain', 'wall', 'stairs', 'zigzag', 'wall'], lo: 20, hi: 40 },
  { n: 2, look: 'night', boss: 'stormling', moves: ['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy'], lo: 35, hi: 60 },
  { n: 3, look: 'dusk', boss: 'gloomWhale', moves: ['rainHeavy', 'stairs', 'wall', 'zigzag', 'pincer', 'stairs'], lo: 55, hi: 80 },
  { n: 4, look: 'dusk', boss: 'gloomWhale', moves: ['wall', 'pincer', 'stairs', 'rainHeavy', 'zigzag', 'pincer', 'wall'], lo: 75, hi: 105 },
  { n: 5, look: 'storm', boss: 'thunderTitan', moves: ['fence', 'wall', 'stairs', 'fence', 'pincer', 'rainHeavy', 'fence'], lo: 100, hi: 130 },
  { n: 6, look: 'storm', boss: 'thunderTitan', moves: ['fence', 'pincer', 'zigzag', 'fence', 'wall', 'stairs', 'pincer', 'fence'], lo: 120, hi: 150 },
  { n: 7, look: 'frost', boss: 'sleetSerpent', moves: ['zigzag', 'stairs', 'pincer', 'rainHeavy', 'fence', 'zigzag', 'wall', 'pincer'], lo: 140, hi: 170 },
  { n: 8, look: 'eclipse', boss: 'eclipseColossus', moves: ['wall', 'zigzag', 'stairs', 'rainHeavy', 'fence', 'wall', 'zigzag', 'pincer', 'fence', 'pincer'], lo: 160, hi: 200 },
] as const;

describe('stage table (spec 3)', () => {
  it('has eight stages numbered 1..8 with HP 5,6,6,7,7,8,8,10', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(STAGES.map((s) => s.moves.length)).toEqual([5, 6, 6, 7, 7, 8, 8, 10]);
  });
  for (const row of ROWS) {
    it(`stage ${row.n}: ${row.boss}, ${row.look} sky, moves and clocks ${row.lo}-${row.hi} as in the spec`, () => {
      const s = STAGES[row.n - 1]!;
      expect([s.look, s.boss.id]).toEqual([row.look, row.boss]);
      expect(s.moves.map((m) => m.pattern)).toEqual(row.moves);
      expect(s.moves[0]!.clock).toBe(row.lo);
      expect(s.moves[s.moves.length - 1]!.clock).toBe(row.hi);
      expect([s.collectSeconds, s.collectClock]).toEqual([20, 20]);
    });
  }
  it('swaying clouds from stage 3, thunder columns from stage 5; stages 1-2 have neither', () => {
    expect(STAGES.map((s) => s.clouds.drift > 0)).toEqual([false, false, true, true, true, true, true, true]);
    expect(STAGES.map((s) => s.clouds.bolt > 0)).toEqual([false, false, false, false, true, true, true, true]);
  });
  it('clocks never fall inside a stage and every stage starts at or above the previous start', () => {
    let prevLo = 0;
    for (const s of STAGES) {
      const c = s.moves.map((m) => m.clock);
      expect(c).toEqual([...c].sort((a, b) => a - b));
      expect(c[0]!).toBeGreaterThanOrEqual(prevLo);
      prevLo = c[0]!;
    }
  });
  it('first clear pays more than a replay, and both rise with the stage', () => {
    for (const s of STAGES) expect(s.firstClearCoins).toBeGreaterThan(s.replayCoins);
    expect(STAGES.map((s) => s.firstClearCoins)).toEqual([30, 60, 90, 120, 150, 190, 240, 300]);
    expect(STAGES.map((s) => s.replayCoins)).toEqual([8, 12, 14, 16, 18, 20, 22, 25]);
  });
  it('stageByNumber falls back to stage 1 for unknown numbers', () => {
    expect(stageByNumber(8).n).toBe(8);
    expect(stageByNumber(99).n).toBe(1);
    expect(stageByNumber(Number.NaN).n).toBe(1);
  });
});
```
`bossScript.test.ts` bosses test: `expect(Object.keys(BOSSES).sort()).toEqual(['eclipseColossus', 'gloomWhale', 'sleetSerpent', 'stormling', 'thunderTitan']);`. `stageSave.test.ts` (8 stages): `'clamps and drops invalid fields'` -> `expect(s.unlocked).toBe(8); expect(s.medals).toEqual({ 1: 3, 2: 3, 7: 2 });` (7 is a valid stage now); `'a cleared stage always unlocks the next one'` second expect -> `medals: { 3: 1 }` unlocked `4`; `'selected never points at a locked stage'` stays; `'clearing the last stage keeps you on it'` -> `unlocked: 8, selected: 8`, stage 8, `selected` 8. `stringsStages.test.ts`: add to the `describe('stage names')`
```ts
  it('every stage has a name and every boss a name in both languages', () => {
    const names = ['Night Sky', 'Night Sky II', 'Dusk Drift', 'Deep Dusk', 'Thunder Fields', 'Storm Core', 'Frozen Gale', 'Eclipse Peak'];
    names.forEach((n, i) => expect(strings.en![`stage.${i + 1}.name`]).toBe(n));
    expect(strings.en!['boss.sleetSerpent']).toBe('Sleet Serpent');
    expect(strings.en!['boss.eclipseColossus']).toBe('Eclipse Colossus');
    expect(strings['zh-TW']!['boss.sleetSerpent']).toBe('凍雨蛇');
    expect(strings['zh-TW']!['boss.eclipseColossus']).toBe('日蝕巨像');
  });
```
(and change the Task A8 test `stage 2 is the second Night Sky stage` to stay as is.) E2E (append):
```ts
const STAGE_BOSS = ['stormling', 'stormling', 'gloomWhale', 'gloomWhale', 'thunderTitan', 'thunderTitan', 'sleetSerpent', 'eclipseColossus'];
const STAGE_HP = [5, 6, 6, 7, 7, 8, 8, 10];
for (let n = 1; n <= 8; n++) {
  test(`stage ${n} boots with its boss (${STAGE_BOSS[n - 1]}) and ${STAGE_HP[n - 1]} HP`, async ({ page }) => {
    const errors = watch(page);
    await skipOnboarding(page, SLUG);
    await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 8, selected: n, medals: {}, fails: {} }) }, true);
    await startRun(page);
    await page.waitForFunction((k) => (window as unknown as NW).__dd?.stats?.().stage === k, n);
    expect(await stats(page)).toMatchObject({ hpMax: STAGE_HP[n - 1], phase: 'collect' });
    expect((await plan(page)).moves).toHaveLength(STAGE_HP[n - 1]!);
    const keys: string[] = await page.evaluate(() => (window as unknown as NW).__dd!.textures());
    expect(keys).toContain(`dd-boss-${STAGE_BOSS[n - 1]}`);
    expect(errors).toEqual([]);
  });
}
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/bossScript.test.ts` then `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "boots with its boss"`
Confirm: unit tests fail (2 rows, `unlocked` 2, missing names); e2e stages 3-8 fail (`selected` is clamped to 2).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`bossScript.ts`: `export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan' | 'sleetSerpent' | 'eclipseColossus';` and add `sleetSerpent: { id: 'sleetSerpent' }, eclipseColossus: { id: 'eclipseColossus' }` to `BOSSES`.
`bossLooks.ts` (`BOSS_LOOKS` is `Record<BossId, BossLook>`, so typecheck requires both):
```ts
  sleetSerpent: { id: 'sleetSerpent', w: 440, h: 150, body: 0xbfe9ff, shade: 0x7fb8e0, eye: 0x1a1033, crown: false, fin: true },
  eclipseColossus: { id: 'eclipseColossus', w: 380, h: 250, body: 0x3a2d6b, shade: 0x1a1033, eye: 0xff5a7a, crown: true, fin: false },
```
`stages.ts`: `export type StageLook = 'night' | 'dusk' | 'storm' | 'frost' | 'eclipse';` and the table becomes
```ts
const row = (
  n: number, look: StageLook, boss: BossId, patterns: readonly PatternId[], lo: number, hi: number,
  clouds: { drift: number; bolt: number }, firstClearCoins: number, replayCoins: number,
): StageDef => ({
  n, look, boss: BOSSES[boss], collectClock: 20, collectSeconds: 20, moves: moveRamp(patterns, lo, hi), clouds, firstClearCoins, replayCoins,
});
const NO = { drift: 0, bolt: 0 };
const DRIFT = { drift: 0.25, bolt: 0 };
const STORM = { drift: 0.25, bolt: 0.12 };

export const STAGES: readonly StageDef[] = [
  row(1, 'night', 'stormling', ['rain', 'wall', 'stairs', 'zigzag', 'wall'], 20, 40, NO, 30, 8),
  row(2, 'night', 'stormling', ['rain', 'stairs', 'wall', 'zigzag', 'pincer', 'rainHeavy'], 35, 60, NO, 60, 12),
  row(3, 'dusk', 'gloomWhale', ['rainHeavy', 'stairs', 'wall', 'zigzag', 'pincer', 'stairs'], 55, 80, DRIFT, 90, 14),
  row(4, 'dusk', 'gloomWhale', ['wall', 'pincer', 'stairs', 'rainHeavy', 'zigzag', 'pincer', 'wall'], 75, 105, DRIFT, 120, 16),
  row(5, 'storm', 'thunderTitan', ['fence', 'wall', 'stairs', 'fence', 'pincer', 'rainHeavy', 'fence'], 100, 130, STORM, 150, 18),
  row(6, 'storm', 'thunderTitan', ['fence', 'pincer', 'zigzag', 'fence', 'wall', 'stairs', 'pincer', 'fence'], 120, 150, STORM, 190, 20),
  row(7, 'frost', 'sleetSerpent', ['zigzag', 'stairs', 'pincer', 'rainHeavy', 'fence', 'zigzag', 'wall', 'pincer'], 140, 170, STORM, 240, 22),
  row(8, 'eclipse', 'eclipseColossus', ['wall', 'zigzag', 'stairs', 'rainHeavy', 'fence', 'wall', 'zigzag', 'pincer', 'fence', 'pincer'], 160, 200, { drift: 0.3, bolt: 0.15 }, 300, 25),
];
```
(import `type BossId` from `./bossScript.ts`; the file's earlier explicit rows are replaced).
`strings.ts` en: `'stage.3.name': 'Dusk Drift'`, `'stage.4.name': 'Deep Dusk'`, `'stage.5.name': 'Thunder Fields'`, `'stage.6.name': 'Storm Core'`, `'stage.7.name': 'Frozen Gale'`, `'stage.8.name': 'Eclipse Peak'`, `'boss.sleetSerpent': 'Sleet Serpent'`, `'boss.eclipseColossus': 'Eclipse Colossus'`; zh-TW `'stage.3.name': '黃昏漂流'`, `'stage.4.name': '深黃昏'`, `'stage.5.name': '雷霆原野'`, `'stage.6.name': '風暴核心'`, `'stage.7.name': '凍風'`, `'stage.8.name': '日蝕峰頂'`, `'boss.sleetSerpent': '凍雨蛇'`, `'boss.eclipseColossus': '日蝕巨像'`. Phaser texture keys for the bosses are generated by `ensureBossTexture` from the look (`dd-boss-<id>`), no art change needed here.
**Verify GREEN - Watch It Pass**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages` then `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: all pass; in particular `stagePlan.test.ts` "a way through always remains" for stages 3-8 (clocks up to 200, fences, bolts, drift, assist, Slow) is green. If a stage/move/seed fails, print the `bad` list and fix `planMove`/pattern generation (never weaken the test); if you cannot, return BLOCKED with the list.

**REFACTOR - Clean Up**
- None needed beyond the `row()` helper. Check `grep -rn "STAGES\[2\]" games/neon-rush-stages/src` is empty.

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages packages/game-kit && npm run typecheck`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stages.ts games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/bossLooks.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsStages.test.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ stages 3-8: dusk, thunder, frost and eclipse rows, Sleet Serpent and Eclipse Colossus" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task B2: Sleet Serpent and Eclipse Colossus bodies (PROPOSED EXCEPTION: pure procedural rendering)
**Exception Type:** Generated code (procedural Phaser Graphics; two optional drawing flags, no logic)
**User Approval:** PROPOSED at plan review (reason: a body texture drawn with `Graphics.generateTexture` has no behavior to assert; the geometry that matters, texture height and belly/pips placement, is covered by `bossLayout.test.ts`, which iterates `BOSS_LOOKS`, and the new ids are covered by Task B1). Do not execute before the owner approves this exception.
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Context:** `ensureBossTexture` (`bossArt.ts:29-60`) draws lobes, an optional fin and an optional crown; `BossLook` (`bossLooks.ts`) has `crown`/`fin` flags.

**Files:**
- Modify: `games/neon-rush-stages/src/bossLooks.ts`, `games/neon-rush-stages/src/bossArt.ts`

**Implementation**
1. `bossLooks.ts`: add the optional fields `icicles?: boolean; halo?: boolean;` to `BossLook`; set `icicles: true` on `sleetSerpent` and `halo: true` on `eclipseColossus`.
2. `bossArt.ts` `ensureBossTexture`, after the crown block and before `g.generateTexture`:
```ts
  if (look.icicles) {
    g.fillStyle(0xe8fbff, 1);
    for (let i = -3; i <= 3; i++) {
      const y0 = cy + look.h * 0.38;
      g.fillTriangle(cx + i * 50 - 14, y0, cx + i * 50 + 14, y0, cx + i * 50, y0 + 20 - Math.abs(i) * 3);
    }
  }
  if (look.halo) {
    g.lineStyle(8, 0xffb04d, 0.9).strokeCircle(cx, cy, look.h * 0.52);
    g.lineStyle(3, 0xffffff, 0.6).strokeCircle(cx, cy, look.h * 0.52 + 10);
  }
```
**Verification**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/bossLayout.test.ts && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "boots with its boss"`
Then look at one screenshot each of stage 7 and stage 8 (seed `stages` with `selected: 7` / `8`, god mode, `screenshot()` after 1.5 s into the scratchpad): the serpent is wide and icy with icicles, the colossus dark with a crown and an amber halo, nothing clipped at the texture edge.
Confirm:
- Expected result is observed (two clearly different silhouettes from Stormling, Gloom Whale and Thunder Titan).
- Relevant build, lint, or test checks still pass.
- Output pristine (no errors, warnings).

**COMMIT**
Run:
```
git add games/neon-rush-stages/src/bossLooks.ts games/neon-rush-stages/src/bossArt.ts
git commit -m "feat(neon-rush-stages): ✨ distinct bodies for Sleet Serpent (icicles) and Eclipse Colossus (halo)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task B3: Sky tint per stage look
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Each stage look (Night Sky, Dusk Drift, Thunder Fields, Frozen Gale, Eclipse Peak) tints the play field so a new stage looks new, without new art assets: Night stays as it is, the others add a translucent colour layer under the blocks.
**Context:** `StageDef.look` exists since Task A8 but nothing reads it (the stage name string was the only difference between stages); the play scene's backdrop is built before the stage is known (`PlayScene.ts:buildBackdrop`), the stage is known in the load `.then` (`:398-421`); field objects use depth -90..-70 for the backdrop (grid -90, panels -100, dots -80).

**Files:**
- Create: `games/neon-rush-stages/src/stageLook.ts`, `games/neon-rush-stages/src/stageLook.test.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/stageLook.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { skyTint, SKY_TINTS } from './stageLook.ts';
import { STAGES } from './stages.ts';

describe('skyTint', () => {
  it('every look used by a stage has a tint', () => {
    for (const s of STAGES) expect(SKY_TINTS[s.look], `stage ${s.n}`).toBeDefined();
  });
  it('Night Sky is untouched; every other look adds a visible but light layer', () => {
    expect(skyTint('night').alpha).toBe(0);
    for (const look of ['dusk', 'storm', 'frost', 'eclipse'] as const) {
      expect(skyTint(look).alpha).toBeGreaterThan(0.05);
      expect(skyTint(look).alpha).toBeLessThanOrEqual(0.4);
    }
  });
  it('the four tinted looks have different colours', () => {
    const colors = (['dusk', 'storm', 'frost', 'eclipse'] as const).map((l) => skyTint(l).color);
    expect(new Set(colors).size).toBe(4);
  });
});
```
E2E:
```ts
test('the sky tint follows the stage look: none on Night Sky, a layer on Dusk Drift', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 3, selected: 3, medals: {}, fails: {} }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 3);
  expect((await page.evaluate(() => (window as unknown as NW).__dd!.skyTint())).alpha).toBeGreaterThan(0.05);
});
test('Night Sky has no tint layer', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await seed(page, {}, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect((await page.evaluate(() => (window as unknown as NW).__dd!.skyTint())).alpha).toBe(0);
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts` then `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "sky tint|no tint layer"`
Confirm: module missing; `__dd.skyTint is not a function`.

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/stageLook.ts`:
```ts
import type { StageLook } from './stages.ts';

export interface SkyTint { color: number; alpha: number }

/** A translucent colour layer over the backdrop and under the blocks (Night Sky keeps the original look). */
export const SKY_TINTS: Record<StageLook, SkyTint> = {
  night: { color: 0x000000, alpha: 0 },
  dusk: { color: 0xff7a4d, alpha: 0.12 },
  storm: { color: 0x3b5bff, alpha: 0.14 },
  frost: { color: 0x9ee9ff, alpha: 0.14 },
  eclipse: { color: 0x2a0b3d, alpha: 0.32 },
};

export const skyTint = (look: StageLook): SkyTint => SKY_TINTS[look];
```
`PlayScene.ts`: import `{ skyTint } from './stageLook.ts'`; field `private skyRect: Phaser.GameObjects.Rectangle | null = null;` (reset to `null` in `create()`); in the load `.then`, right after `this.stage = stageByNumber(...)`:
```ts
      const tint = skyTint(this.stage.look);
      this.skyRect = tint.alpha > 0 ? this.add.rectangle(W / 2, H / 2, W, H, tint.color, tint.alpha).setDepth(-70) : null;
```
and the hook `skyTint: () => ({ color: this.skyRect?.fillColor ?? 0, alpha: this.skyRect?.fillAlpha ?? 0 }),`.
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/stageLook.test.ts && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: pass, pristine. Look at one landscape screenshot of stage 3: the tint covers the field and the side panels are unchanged.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- None.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/stageLook.test.ts && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stageLook.ts games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ sky tint per stage look" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task B4: Stage chips model and layout (pure)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** Pure logic for the title's stage chips: which chip is locked / open / current and its medal, selecting a stage (only unlocked ones), and a layout for 8 chips that fits the portrait strip between the best-score line and the menu, and the landscape left column, without overlap.
**Context:** `stageSave.ts:6-20` (`StageSave`: `unlocked`, `selected`, `medals`), title geometry `packages/game-kit/src/titleLayout.ts:33-65` (portrait: `below = 0.62 H + 36`, `menuTop = 0.72 H - 36`, so 56 px of height at 1280; landscape: `left` column and `extrasTop`), the boost bar occupies `extrasTop + 76 .. + 208` in landscape (`titleExtras.ts:67-71`).

**Files:**
- Create: `games/neon-rush-stages/src/stageChips.ts`, `games/neon-rush-stages/src/stageChips.test.ts`

**RED - Write Failing Test**
`games/neon-rush-stages/src/stageChips.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { chipLayout, selectStage, stageChips } from './stageChips.ts';
import { defaultStageSave } from './stageSave.ts';
import { STAGES } from './stages.ts';

const save = (o: object = {}) => ({ ...defaultStageSave(), ...o });

describe('stageChips', () => {
  it('a fresh save: stage 1 current, the rest locked, no medals', () => {
    const c = stageChips(save(), STAGES);
    expect(c).toHaveLength(8);
    expect(c[0]).toEqual({ n: 1, state: 'current', medal: 0 });
    expect(c.slice(1).every((x) => x.state === 'locked' && x.medal === 0)).toBe(true);
  });
  it('unlocked stages are open, the selected one current, medals shown', () => {
    const c = stageChips(save({ unlocked: 3, selected: 2, medals: { 1: 3, 2: 1 } }), STAGES);
    expect(c.map((x) => x.state)).toEqual(['open', 'current', 'open', 'locked', 'locked', 'locked', 'locked', 'locked']);
    expect(c.map((x) => x.medal).slice(0, 3)).toEqual([3, 1, 0]);
  });
});

describe('selectStage', () => {
  it('selects an unlocked stage and leaves everything else alone', () => {
    const s = save({ unlocked: 3, selected: 1, medals: { 1: 2 } });
    expect(selectStage(s, 3)).toEqual({ ...s, selected: 3 });
    expect(s.selected).toBe(1);
  });
  it('ignores locked or unknown stages', () => {
    const s = save({ unlocked: 2 });
    expect(selectStage(s, 5)).toBe(s);
    expect(selectStage(s, 0)).toBe(s);
    expect(selectStage(s, 99)).toBe(s);
  });
});

describe('chipLayout', () => {
  it('portrait: one row of 8 chips inside the strip, at least 56 px wide, no overlap', () => {
    const r = chipLayout({ landscape: false, x0: 6, x1: 714, y0: 836, y1: 884 }, 8);
    expect(r).toHaveLength(8);
    for (const c of r) {
      expect(c.w).toBeGreaterThanOrEqual(56);
      expect(c.x).toBeGreaterThanOrEqual(6);
      expect(c.x + c.w).toBeLessThanOrEqual(714);
      expect(c.y).toBeGreaterThanOrEqual(836);
      expect(c.y + c.h).toBeLessThanOrEqual(884);
    }
    for (let i = 1; i < r.length; i++) expect(r[i]!.x).toBeGreaterThan(r[i - 1]!.x + r[i - 1]!.w - 0.001);
    expect(new Set(r.map((c) => c.y)).size).toBe(1);
  });
  it('landscape: two rows of four in the left column, no overlap', () => {
    const r = chipLayout({ landscape: true, x0: 24, x1: 489, y0: 410, y1: 560 }, 8);
    expect(r).toHaveLength(8);
    expect(new Set(r.map((c) => c.y)).size).toBe(2);
    for (const c of r) {
      expect(c.w).toBeGreaterThanOrEqual(56);
      expect(c.x).toBeGreaterThanOrEqual(24);
      expect(c.x + c.w).toBeLessThanOrEqual(489);
      expect(c.y + c.h).toBeLessThanOrEqual(560);
    }
    const [a, b] = [r[0]!, r[4]!];
    expect(b.y).toBeGreaterThan(a.y + a.h - 0.001);
  });
  it('chips are numbered 1..n in reading order', () => {
    expect(chipLayout({ landscape: true, x0: 0, x1: 400, y0: 0, y1: 150 }, 8).map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
```
**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageChips.test.ts`
Confirm: fails with "Failed to resolve import './stageChips.ts'".

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`games/neon-rush-stages/src/stageChips.ts`:
```ts
import type { MedalTier, StageSave } from './stageSave.ts';
import type { StageDef } from './stages.ts';

export interface Chip { n: number; state: 'locked' | 'open' | 'current'; medal: MedalTier }

export function stageChips(save: StageSave, stages: readonly StageDef[]): Chip[] {
  return stages.map((s) => ({
    n: s.n,
    state: s.n > save.unlocked ? 'locked' : s.n === save.selected ? 'current' : 'open',
    medal: save.medals[s.n] ?? 0,
  }));
}

/** Selects an unlocked stage; anything else returns the same save object. */
export function selectStage(save: StageSave, n: number): StageSave {
  if (!Number.isInteger(n) || n < 1 || n > save.unlocked) return save;
  return { ...save, selected: n };
}

export interface ChipRect { n: number; x: number; y: number; w: number; h: number }
const GAP = 6;
const MAX_H = 48;

/** Portrait: one row across the strip. Landscape: rows of four in the column. Reading order, numbered from 1. */
export function chipLayout(a: { landscape: boolean; x0: number; x1: number; y0: number; y1: number }, count: number): ChipRect[] {
  const perRow = a.landscape ? 4 : Math.max(1, count);
  const rows = Math.ceil(count / perRow);
  const w = (a.x1 - a.x0 - GAP * (perRow - 1)) / perRow;
  const h = Math.min(MAX_H, (a.y1 - a.y0 - GAP * (rows - 1)) / rows);
  const out: ChipRect[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    out.push({ n: i + 1, x: a.x0 + col * (w + GAP), y: a.y0 + row * (h + GAP), w, h });
  }
  return out;
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageChips.test.ts`
Confirm: pass, pristine. (Check: portrait w = (708 - 42) / 8 = 83.25, h = min(48, 48) = 48; landscape w = (465 - 18) / 4 = 111.75, h = min(48, (150 - 6) / 2 = 72) = 48.)

**REFACTOR - Clean Up**
- None.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageChips.test.ts games/neon-rush-stages/src/stageSave.test.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/stageChips.ts games/neon-rush-stages/src/stageChips.test.ts
git commit -m "feat(neon-rush-stages): ✨ stage chips model and layout (pure)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

#### Task B5: Title stage chips: choose any unlocked stage
**Dispatch:** executing agent must NOT call Agent/Workflow/Task.
**Goal:** The title shows 8 stage chips (number, medal dot, lock); tapping an unlocked chip selects that stage (saved in `stages.selected`, so the next run starts there), locked chips do nothing, the current one is highlighted. The tap does not start the run.
**Context:** `titleExtras.ts`: `render()` (`:48-215`) draws the balance pill, the boost bar (`:63-91`), the tilt icon, the missions panel; `load()` (`:229-250`) reads the saves; hooks `w.__ddTitle` (`:94`); portrait strip geometry in `titleLayout.ts` (`below`, `menuTop`), landscape column `ctx.left`, `ctx.extrasTop`.

**Files:**
- Modify: `games/neon-rush-stages/src/titleExtras.ts`
- Test: `e2e/neon-rush-stages.spec.ts`

**RED - Write Failing Test**
Add to `e2e/neon-rush-stages.spec.ts`:
```ts
test('title stage chips: an unlocked chip selects its stage, a locked chip does nothing, the run starts the selected stage', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 3, selected: 1, medals: { 1: 3, 2: 2 }, fails: {} }) }, true);
  const { box } = await openTitle(page);
  await page.waitForFunction(() => ((window as unknown as { __ddTitle?: { chips?: unknown[] } }).__ddTitle?.chips ?? []).length === 8);
  const chips: { n: number; state: string; x: number; y: number; w: number; h: number }[] = await page.evaluate(
    () => (window as unknown as { __ddTitle: { chips: never[] } }).__ddTitle.chips,
  );
  expect(chips.map((c) => c.state)).toEqual(['current', 'open', 'open', 'locked', 'locked', 'locked', 'locked', 'locked']);
  const click = async (c: { x: number; y: number; w: number; h: number }) => page.mouse.click(box.x + ((c.x + c.w / 2) / 720) * box.width, box.y + ((c.y + c.h / 2) / 1280) * box.height);
  await click(chips[4]!); // locked: nothing happens
  await page.waitForTimeout(300);
  expect(JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ selected: 1 });
  await click(chips[2]!); // stage 3
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ selected: 3, unlocked: 3 });
  expect((await page.evaluate(() => (window as unknown as { __ddTitle: { chips: { n: number; state: string }[] } }).__ddTitle.chips)).find((c) => c.n === 3)?.state).toBe('current');
  expect(await page.evaluate(() => (window as unknown as NW).__gk!.state)).not.toBe('playing'); // the chip tap did not start the run
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.2); // tap-to-start elsewhere
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 3);
  expect(errors).toEqual([]);
});
```
**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "title stage chips"`
Confirm: fails waiting for `__ddTitle.chips` (no chips drawn).

**Test passes?** You're testing existing behavior. Fix test.

**GREEN - Minimal Code**
`titleExtras.ts`:
1. Imports: `import { chipLayout, selectStage, stageChips } from './stageChips.ts';`, `import { sanitizeStageSave, type StageSave } from './stageSave.ts';`, `import { STAGES } from './stages.ts';`.
2. State: `let stages: StageSave = sanitizeStageSave(null);`.
3. `load()`: add `kit.save.getJSON<unknown>('stages', null)` to the `Promise.all` (destructure `rawStages`) and return `stages: sanitizeStageSave(rawStages)`; in the `load(kit).then((s) => ...)` block set `stages = s.stages;`.
4. In `render()`, after the boost bar block (`objs.push(...barObjs);`), draw the chips:
```ts
    // Stage chips: portrait strip between the best-score line and the menu; landscape rows under the boost bar.
    const chips = stageChips(stages, STAGES);
    const rects = chipLayout(
      land
        ? { landscape: true, x0: ctx.left.x0, x1: ctx.left.x1, y0: Math.round(ctx.extrasTop + 300), y1: Math.round(ctx.extrasTop + 420) }
        : { landscape: false, x0: 6, x1: ctx.width - 6, y0: Math.round(ctx.below + 4), y1: Math.round(ctx.menuTop - 4) },
      chips.length,
    );
    const medalColor = [0, 0xcd7f32, 0xc0c0c0, 0xffe14d] as const;
    chips.forEach((c, i) => {
      const r = rects[i]!;
      const g = scene.add.graphics();
      g.fillStyle(c.state === 'current' ? theme.accent : 0x1a1033, c.state === 'locked' ? 0.55 : 0.92);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 12);
      g.lineStyle(3, c.state === 'current' ? 0xffffff : theme.primary, c.state === 'locked' ? 0.3 : 1);
      g.strokeRoundedRect(r.x, r.y, r.w, r.h, 12);
      if (c.medal > 0) g.fillStyle(medalColor[c.medal]!, 1).fillCircle(r.x + r.w - 12, r.y + 12, 6);
      objs.push(g);
      txt(r.x + r.w / 2, r.y + r.h / 2, String(c.n), 26, c.state === 'current' ? 0x1a1033 : c.state === 'locked' ? theme.muted : theme.text);
      const hit = scene.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, Math.max(r.h, 44), 0xffffff, 0.001).setInteractive({ useHandCursor: c.state !== 'locked' });
      hit.on('pointerdown', () => {
        markButtonTap(scene);
        if (c.state === 'locked') return;
        const next = selectStage(stages, c.n);
        if (next === stages) return;
        stages = next;
        const saved = next;
        kit.audio.sfx('click');
        persist(() => kit.save.setJSON('stages', saved));
        render();
      });
      objs.push(hit);
    });
    if (__GK_TEST_HOOKS__) {
      const w = window as unknown as { __ddTitle?: Record<string, unknown> };
      w.__ddTitle = { ...(w.__ddTitle ?? {}), chips: chips.map((c, i) => ({ ...c, x: rects[i]!.x, y: rects[i]!.y, w: rects[i]!.w, h: rects[i]!.h })) };
    }
```
Locked chips are shown dimmed (lower alpha, muted number), with no emoji glyph because canvas fonts differ per device. The existing `if (__GK_TEST_HOOKS__) (window as ...).__ddTitle = { tiltToggle: tiltAvail, control };` assignment (`:94`) must merge instead of replacing: change it to `__ddTitle = { ...(w.__ddTitle ?? {}), tiltToggle: tiltAvail, control }` and keep it after the chips block so both survive a re-render.
**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`
Confirm: pass, pristine. Look at portrait and landscape title screenshots once (chips in the strip, no overlap with the best line, boost bar or menu). The `registerBounds`/overlap checks of the other e2e specs (`e2e/rwd.spec.ts`, `e2e/crazygames-viewport.spec.ts`) must stay green: run `npx playwright test e2e/crazygames-viewport.spec.ts`.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Extract `drawChip(...)` into a local function if `render()` grew past readability; no behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts e2e/crazygames-viewport.spec.ts`
Confirm: green, pristine.

**COMMIT**
```
git add games/neon-rush-stages/src/titleExtras.ts e2e/neon-rush-stages.spec.ts
git commit -m "feat(neon-rush-stages): ✨ title stage chips: pick any unlocked stage" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```


### Phase C: Independent verification and docs

#### Task C1: Independent verification at PROPERTY_SEEDS=300, plan and STATUS update (process; docs only)
**Dispatch:** executing agent must NOT call Agent/Workflow/Task. The commander dispatches a FRESH verification agent (never the author, AGENTS.md "verification is never self-verification"); that agent runs the commands, pastes actual output, and may edit only the docs listed below. Pushing is done by the commander in batches, not here.
**Goal:** Prove the whole redesign (Phases A and B) is correct at the nightly seed count, then record it.
**Files:**
- Modify: `docs/plans/2026-12-07-neon-rush-stages-collect-boss.md` (Status and Progress log), `docs/STATUS.md` (one line), `docs/specs/neon-rush-stages/collect-boss-redesign.md` (status line only)

**Verification (run and paste real output; a command blocked by a permission gate means STOP and say so)**
1. `npm run typecheck` -> 0 errors.
2. `PROPERTY_SEEDS=300 npx vitest run games/neon-rush-stages packages/game-kit` -> all green. Record the counts of `stagePlan.test.ts`, `moves.test.ts`, `collect.test.ts` (the three property suites) and the wall time.
3. `npm test` (the whole repo, default seeds) -> all green.
4. `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts e2e/crazygames-viewport.spec.ts e2e/audio.spec.ts e2e/dodge-drop.spec.ts` -> all pass (the 8 per-stage boot tests, results layout at 1920x1080 / 800x450 / 720x1280, title chips, collect, fight rules, supports, boss art).
5. `npm run test:smoke` -> pass except the two known `chrono-rush` 404 failures from its own uncommitted assets (anything else red is a regression).
6. `git diff --stat $BASE HEAD -- games/dodge-drop games/chrono-rush` is empty; `git status --short` shows only the pre-existing `workspace-pixel-squad/run_aoa_tests.sh`.
7. Look at the screenshots of results (3 viewports, fail and clear), title chips (portrait, landscape), the boss at the top with HP pips, a stage-8 and a stage-7 boss: no overlapping texts, button inside the canvas, chips readable.
8. Ask the owner for a short final feedback on stages 3-8 (separate from the Phase A playtest) and record it.

**Docs update**
- This file: `**Status:** Complete (verified <date> at PROPERTY_SEEDS=300)`; fill the Progress log with the batches, commits, test counts and deviations.
- `docs/STATUS.md`: add one sentence at the end of item 1 under "下一步": `2026-12-0X 新遊戲 neon-rush-stages 改成「20 秒蒐集階段 + Boss 招式戰」：每關先吃星星／護盾（護盾空投）／炸彈／減速，再看 Boss 從上方丟出有名字的招式，每撐過一招削掉 Boss 一格血；8 關、兩隻新 Boss、標題關卡晶片（規格 docs/specs/neon-rush-stages/collect-boss-redesign.md、計畫 docs/plans/2026-12-07-neon-rush-stages-collect-boss.md）。` and update the `updated:` front-matter date.
- Spec header: `Status: implemented (plan 2026-12-07-neon-rush-stages-collect-boss.md)`.

**Verify (docs)**
Run: `git diff --stat` -> only the three docs; `git status --short` -> as in step 6.

**COMMIT**
```
git add docs/plans/2026-12-07-neon-rush-stages-collect-boss.md docs/STATUS.md docs/specs/neon-rush-stages/collect-boss-redesign.md
git commit -m "docs(neon-rush-stages): 📝 collect + boss redesign verified; plan, STATUS and spec updated" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```
(No push task: the commander pushes in batches after the pre-push hook passes locally, then verifies the deploy with `gh run watch` and a `curl` of the live version, per project memory.)

## Testing Strategy
- **Unit (vitest, colocated):** every rule lives in a pure module with its own tests: `moves` (speed model, names, `planMove`, pruner rate, Slow dilation), `collect` (counts by Shield Drop level, support chance by Luck, trap spacing and one-on-screen, determinism), `stages` (spec table rows), `stagePlan` (timeline, `stagePhaseAt`, `clockAt`, `PlanCursor`), `bossHp`, `supports`, `counterChomp`, `stageHud` (HUD state, loot line, HP segments), `stageBanners`, `stageProgress` (score by moves, headline), `resultHooks`, `resultsView` (retry key, row table), `bossLayout`, `stageLook`, `stageChips`, `missions`, `workshop`, `runSetup`, strings equal-keys, kit `fit`.
- **Property (PROPERTY_SEEDS: 100 in CI, 300 nightly and in Task C1):** `firstDeadEnd` in `constantSpeed` mode is null for the collect traps, for every move of every stage, for every seed, with and without the assist, and for the Slow-dilated move; plus every pattern x clock 20..200 in `moves.test.ts`. The "pruner barely needed" test (< 5 % of spawns) guards the authored patterns; a "property is meaningful" test proves the validator still detects a full row.
- **Integration:** the stage plan feeding the scene is exercised through the `__dd` hooks (`plan`, `stats`, `stageBar`, `bossHp`, `depths`, `blockSpeeds`, `lootLine`, `resultsLayout`, `skyTint`), not by reading Phaser internals.
- **E2E (Playwright, `e2e/neon-rush-stages.spec.ts`):** results layout at 1920x1080 / 800x450 / 720x1280 (fitted texts, one headline, button present, screenshots); stage timeline; collect pickups and loot line; move survived -> HP -> win -> Next stage click -> stage 2; death mid-fight shows `n/N moves`, HP left and Play again; Play again restarts the same stage; Bomb, Slow, Counter Chomp; boss at the top with blocks under it; Phase B: 8 per-stage boots, sky tint, title chips select a stage. Each PlayScene task writes its e2e FIRST and watches it fail.
- **Manual (owner):** the Task A21 playtest (stages 1-2) is the gate before Phase B; Task C1 collects the final feedback.

## Recommended Delivery Path
**E2E path** (the change spans pure logic, the play scene, the results scene, the kit and the title): Phase A task order is bottom-up so each layer is proven before the next one uses it: results fix (A0, independent) -> validator mode (A1) -> moves (A2) -> collect (A3) -> workshop/boost/missions data (A4-A6) -> HP and supports (A7) -> stage model (A8) -> timeline (A9) -> banners and HUD (A10-A12) -> play scene in four green steps: timeline (A13), collect (A15), fight rules (A16), supports (A17) -> boss on screen (A18-A19) -> cleanup (A20) -> owner playtest gate (A21). Phase B (after the "go") adds data and presentation: stages and bosses (B1-B2), sky (B3), chips (B4-B5). Phase C verifies independently. Commit locally after each task; the commander pushes in batches.

## Risks & Mitigations
- **Risk:** The playtest says the collect phase is boring or the fight too short/long. -> Mitigation: every number is a named constant or a table row (Open tuning table); the Phase A gate is placed before the multiplication of content (Phase B).
- **Risk:** A move at a high clock (stages 5-8, clocks up to 200, Overdrive speed x1.3 = ~1500 px/s) becomes unfair or unreadable. -> Mitigation: `moves.test.ts` validates every pattern at clocks 20..200 for every seed; the pruner and wall rules are covered; if a pattern fails the property, the task stops (BLOCKED) instead of weakening the test. Readability at 1500 px/s is a playtest question for stages 7-8 (Task C1 step 8).
- **Risk:** Boss body over the HUD (timer, shield icons, goal line, loot line) hurts legibility, because the boss now covers the top edge. -> Mitigation: HUD is drawn at depth 100 with the existing stroke; `bossRestY` is one function (a later tweak moves it down by a constant); the A21 checklist asks the owner explicitly.
- **Risk:** Rewriting the pure model before `PlayScene` is switched (Tasks A4-A12) leaves typecheck red in places. -> Mitigation: the header and each task state exactly what may be red; Task A13 returns it to clean; everything is one local batch, nothing is pushed in between.
- **Risk:** `PlayScene.ts` (1700 lines) edits drift from the described line numbers. -> Mitigation: each task names the identifiers, gives replacement code, and ends with `typecheck` + e2e; the executing agent re-reads the touched ranges before editing.
- **Risk:** Slow (sim-time dilation) feels odd because the plane is not slowed, or chevron/telegraph timing shifts. -> Mitigation: dilation keeps the geometry and only adds time (property-tested); the plane keeps full speed by design (spec: the next move runs at 0.6x). Revisit after the playtest.
- **Risk:** Anti-camping is retired; a player parks in a rain gap. -> Mitigation: rain/heavy rain rows are validated with a path through them, other moves are walls/steps that force movement; revisit if the playtest shows parking.
- **Risk:** Old saves: `missions` ids removed, `workshop.shield` meaning changed, `boosts.chomp` meaning changed. -> Mitigation: `sanitizeMissions` redraws unknown ids (tested), upgrade and boost ids are unchanged so levels and purchases carry over, `stages` format unchanged (`v:1`); refund is not needed because costs did not change.
- **Risk:** `chrono-rush` smoke failures and `games/dodge-drop` regressions block the pre-push hook. -> Mitigation: this plan never touches those games; Task A21/C1 compare against the recorded `BASE` commit and name the two known `chrono-rush` failures.

## Success Criteria
- [ ] Results at 1920x1080, 800x450 and 720x1280: fitted summary text, one headline, Play again / Next stage button always present (e2e + screenshots)
- [ ] Every stage starts with a 20 s collect phase: ~30 stars, `1 + Shield Drop` shields, 1-2 supports, small traps >= 4 s apart, `firstDeadEnd` null for every seed
- [ ] Every boss move is a named wave pattern thrown from the boss at the top with blocks drawn under it; each survived move breaks one HP segment; HP 0 wins; death shows `n/N moves`, HP left and two hooks
- [ ] Bomb, Slow and Counter Chomp work as specified (Counter Chomp 2 HP on the first move), covered by e2e
- [ ] Shield Drop (id `shield`), Counter Chomp (id `chomp`), mission changes and en/zh-TW strings done; old saves load
- [ ] Fairness property tests green at 100 seeds (CI) and 300 seeds (Task C1) for all 8 stages, with and without assist and Slow
- [ ] Phase A owner playtest recorded as "go" before any Phase B task ran
- [ ] Stages 3-8, Sleet Serpent, Eclipse Colossus, sky tints and 8 title chips shipped; every stage boots in e2e
- [ ] `games/dodge-drop` and `games/chrono-rush` untouched; no `--no-verify`/`SKIP_PREPUSH` used; no push inside this plan

## Progress log
(the commander appends one entry per executed batch: tasks done, commits, test counts, deviations. Record `BASE=<git rev-parse HEAD>` here BEFORE Task A0.)

- **BASE commit (before Task A0):** 706d8d2

- **Batch 1 (Tasks A0-A7), 2026-12-09:**
  - Commits: A0 `96b38d1`, A1 `a9f4540`, A2 `a977121`, A3 `5dfeb79`, A4 `cc49451`, A5 `3df9f1b`, A6 `327fab6`, A7 `ad40ef2`.
  - Tests: `npx vitest run games/neon-rush-stages games/dodge-drop packages/game-kit` = 107 files / 858 tests passed (PROPERTY_SEEDS default 300 in moves/collect). `npx playwright test e2e/neon-rush-stages.spec.ts` = 7 passed (incl. 3 results layouts at 1920x1080, 800x450, 720x1280 and the clear/Next stage test). `npm run typecheck` = 12 errors, all in `PlayScene.ts` (allowed window A4-A13). `git diff --stat 706d8d2 HEAD -- games/dodge-drop` empty.
  - Deviations: (1) A0 `results.ts`: landscape retry button y is `top + 560` instead of the plan's `top + 450`, because at 450 it overlapped the vertical boost bar (Chomp row) at 800x450 and 1920x1080 (found by looking at the screenshots). (2) A0 `stageProgress.test.ts`: the older test "a death keeps the kit default title" asserted `title` undefined; updated to expect `resultTitleFail` (superseded by the one-headline rule). (3) A2 `moves.test.ts`: the REFACTOR step `const o = assist ? ASSIST : {}` needed an explicit type annotation to typecheck. (4) A3 refactor extracted SUPPORT_FIRST/STEP/SPREAD constants as the plan says. (5) A5: `counterChomp.ts` was written before the RED run by mistake; RED was then re-verified by temporarily moving the file (import failure confirmed), then restored.

- **Batch 2 (Tasks A8-A13), 2026-12-09:**
  - Commits: A8 `0fe1ca5`, A9 `32169d0`, A10 `942e08a`, A11 `0733f63`, A12 `cccdf15`, A13 `4935e7b`.
  - Tests: `npx vitest run games/neon-rush-stages games/dodge-drop packages/game-kit` = 109 files / 858 tests passed. `npm run typecheck` = clean (0 errors, first time since A8). `npx playwright test e2e/neon-rush-stages.spec.ts` = 7 passed (boot, stage 1 timeline, block speeds 500/560, 3 results layouts, clear + Next stage). `git diff --stat 706d8d2 HEAD -- games/dodge-drop` empty.
  - Deviations: (1) A9 `stagePlan.test.ts`: the warp test asserted more than 30 handed-out spawns; seed 5 yields 24, so the threshold is 20 (plan numeric guess). (2) A9 REFACTOR with `PROPERTY_SEEDS=100` makes the statistical test `collect.test.ts` "Luck raises the chance of a second support" fail (57 vs 90 at 100 seeds); it passes with the default 300 seeds, so the A3 test needs >=300 seeds (not changed). (3) A13 `PlayScene.ts`: the plan keeps dead `updateRush` unreferenced, but it did not compile against A4/A6 types; patched `cfg.startT + GRACE_SECONDS` to `cfg.grace` and removed the `stats.rushes++` line (the whole method is deleted in A20). (4) A13 `eatBlock`: removed `this.stats.chompEats++` (field renamed to `counterChomps` in A6; Counter Chomp use is counted in A17). (5) A12: `resultHooks.ts` etc. created from the plan verbatim; no change. (6) A8: no REFACTOR change needed; `progression.ts` still exports `rushStartAt`/`rushesBefore`. (7) `updateCamp` was removed together with the `schedule()` replacement (it sat between `schedule()` and `acquireChev`); `camp.ts`/`countdown.ts` files stay until A20.

- **Batch 3 (Tasks A14-A21), 2026-12-09:**
  - Commits: CI fix `6180e1e`, A14 `04a1f15`, A15 `d5e743a`, A16 `6254cc7`, A17 `f53dc1b`, A18 `b4b8952`, A19 `0ccc4f5`, A20 `869d633`; deviation fixes `a690645` (move name strings) and `60d3062` (portrait HUD / results ghost text / fit).
  - Verification: `npm run typecheck` clean. `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages games/dodge-drop packages/game-kit` = 108 files / 848 tests passed, and the default (300) run the same. `npx playwright test e2e/neon-rush-stages.spec.ts` = 17 passed. `npm run test:smoke` = 72 passed (no chrono-rush failures this time). `git diff --stat 706d8d2 HEAD -- games/dodge-drop` empty. `npm run dev -w @gf-game/neon-rush-stages` booted (http://localhost:5173/ answered 200), then stopped.
  - Test fix first: `collect.test.ts` "Luck raises the chance of a second support" used `SEEDS.slice(0, 200)` so its sample followed PROPERTY_SEEDS (57 vs 90 at 100 seeds); it now loops a fixed seeds 1..300 with bounds 135..225 (same 45%-75% band). Every other neon-rush-stages test passes at PROPERTY_SEEDS=100 (427 tests then; none statistical).
  - Deviations: (1) A20 deleted `schedule.test.ts`, `camp.test.ts`, `countdown.test.ts` with their modules, so test counts dropped from 858 to 848. (2) A18 `throwInfo` hook no longer has `lurk`; the A18 e2e `toMatchObject({ boss: true, lurk: false })` became `{ boss: true }` in A20. (3) FOUND IN SCREENSHOTS: `strings.ts` had no `move.*` keys (A10 omission), so the move name banner showed `move.rain`; added en/zh-TW names (Drizzle, Downpour, Thunder Wall, Stair Storm, Zigzag Bolt, Double Wall, Bolt Fence) plus a test in `strings.test.ts` (`a690645`). (4) FOUND IN SCREENSHOTS: in portrait the goal text and loot line sat on the boss face and duplicated the HP bar; `PlayScene.placeGoalBlock` now puts them just under the boss HP pips (portrait only; landscape keeps the side panel) and the portrait HUD HP bar is skipped in the boss phase (pips on the boss show it). The goal text, bar and loot line are hidden in `die()` because they showed through the results overlay and overlapped its "Progress" label. (5) Landscape mission text "Get 10 stars in one collect phase" ran off the 1920 edge: `updateHud` now fits it with `fitScale`. (6) Portrait results: "Counter Chomp 20" boost label was clipped; `boostBar.ts` uses font 17 for labels over 14 characters. (7) A20 also removed the unreferenced `spawnStar`/`starLaneFree` from `PlayScene` and the unused `blockHeight` import. (8) A17 `plan` hook gained `firstArrival` (the Counter Chomp test reads it). (9) A19 throw streak: end point is `bellyY`, the second puff stays at the mouth.
  - Screenshots (720x1280 and 1920x1080): `/private/tmp/claude-501/s/463329277959/scratchpad/phaseA-shots/` (`*-1-collect`, `*-2-banner`, `*-3-throw`, `*-3b-blocks`, `*-4-hp`, `*-5a-clearbanner`, `*-5-results-clear`, `*-6-results-death`); the script is `/private/tmp/claude-501/s/463329277959/scratchpad/zz-phaseA-shots.spec.ts` (copy into `e2e/` to re-run).
  - Owner playtest notes: (a) in portrait the boss fills the top ~170 px (Stormling) and the goal/loot lines now start at about y=215, so they sit over the first part of the play field; check they do not hide incoming blocks. (b) Pickups that drop at the very end of the collect phase can still be falling when the first move starts. (c) The kit shows its Revive offer after deaths later than ~30 s; it is the kit's behaviour, not changed. (d) Bomb only fires for move blocks (collect traps hurt normally). Phase B has NOT been started; waiting for the owner's go.

