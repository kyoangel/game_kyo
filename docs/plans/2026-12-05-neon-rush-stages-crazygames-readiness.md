# Neon Rush: Storm Bosses - CrazyGames "New"-category readiness (stages 4-5, upgrade-gated progression, store presence, submission gate) Implementation Plan

> **For Agent:** Execute this plan task-by-task. Follow each step exactly, verify test results before proceeding, and commit after each task.
> **TDD Rule:** No production code without a failing test first.
> **Starts after Task 40** of `docs/plans/2026-12-02-neon-rush-stages-boss.md` (Phase 6: the owner has played the live site build and said go). Task numbers here continue that plan: 41-69. The modules this plan builds on (`stages.ts` `StageDef` / `STAGES`, `bossScript.ts` `BossDef` / `BOSSES`, `stageSave.ts`, `almostThere.ts`, `stageClouds.ts`, `stageLook.ts`, `stageBanners.ts`, `titleExtras.ts` chips, `results.ts`, the `__dd` / `__ddTitle` e2e hooks) are created by Tasks 5-35 of that plan; the API names used below are copied from its code blocks (each task's context line cites the task).
> **Owner decisions (2026-12-05):** target game = `games/neon-rush-stages` (Neon Rush endless stays site-only); length = 5 stages, with upgrades as the way past the late stages; art = polished procedural 2D plus a bright cover, no 3D.
> **Dispatch note (AGENTS.md):** Executing agents must NOT call Agent/Workflow/Task (every task repeats this). Independent verification (Tasks 47, 56, 69) is done by a fresh agent dispatched by the commander, never by the author. Reviewers run inline (project memory: no background reviewer subagents).
> **Commit trailer:** every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (shown as a second `-m` in each COMMIT step). Commit locally after each task; push once, at the end (Task 69). Never `SKIP_PREPUSH`.
> **Do not touch `games/dodge-drop`.** Neon Rush (endless) stays exactly as it is; `git diff --stat bc3a3a6 -- games/dodge-drop` must stay empty. Version stays `0.1.x` until Task 68 sets `1.0.0`. Submit on CrazyGames is clicked by the owner only.
> **Test command convention (same as the existing plan, repo root):** single file `npx vitest run games/neon-rush-stages/src/<file>.test.ts`; typecheck `npm run typecheck`; all unit tests `npm test`; nightly strength `PROPERTY_SEEDS=300 npm test`; smoke `npm run test:smoke`; one e2e file `npm run build:local && npx playwright test e2e/<file>.spec.ts`. (`games/neon-rush-stages/package.json` has no `test` script, so `npm test -w games/neon-rush-stages` does not exist; vitest runs from the root.)

**Goal:** Make `games/neon-rush-stages` clear the CrazyGames "New"-category bar: a 10-20 minute session through 5 stages where upgrades are the way past the late bosses, a bright store front door, a character-hook description, a passed checklist and playtest, then a version 1.0.0 submission that the owner confirms.
**Architecture:** Stages 4 and 5 are data rows (`StageDef` + `BossDef`) on the existing stage engine, so the same `SpawnScheduler` + `firstDeadEnd` fairness guarantee and property tests cover them. A new pure module `stagePower.ts` turns Workshop levels into one "power" number against a per-stage recommendation; the title, the stage banner and the results hook read it; a pure `economySim.ts` proves the whole economy lands the full clear in 10-20 minutes. Art, cover, video, copy and the submission steps are proposed exceptions with owner review.
**Tech Stack:** TypeScript, Phaser 3, vitest (colocated `*.test.ts`), Playwright e2e (`e2e/`), npm workspaces, `packages/game-kit`, `scripts/` (`covers`, `store-video`, `build:portals`, `publish:prep`), the `/publish-crazygames` skill.
**Complexity Path:** `E2E path` (user-facing, multi-layer: data -> scheduler -> scene -> save -> results -> title -> store; same as the parent plan).
**Status:** Approved 2026-12-06. Owner decisions: all PROPOSED EXCEPTION tasks (58, 59, 60, 61, 62, 63, 65, 66, 67, 69) approved under the exception contract; every open question / tuning value uses its default (tune after playtest). Waiting for: the parent plan Task 40 (owner go).

Research and approval: `docs/specs/game-design/research-crazygames-new-category.md` (snapshot of the 70 games in the CrazyGames "New" category, 2026-12-05); approved high-level plan `/Users/kyolai/.claude-personal/plans/delightful-hatching-dragonfly-of-a0ef4638-310e-40b2-8a89-2e552cb93bea.md`. Spec of the stage engine: `docs/specs/neon-rush-stages/stages-boss.md` (section 3 "Adding stage 4/5 = a `StageDef` row + a `BossDef`, data only"; surges every 30 s from clock 180 s).

---

## Requirements

### User Stories
- As a CrazyGames player, I want a run, a reward and an upgrade loop that makes me want one more try, so that I play for 10 minutes or more in one session.
- As a returning player, I want the results to tell me what to upgrade to beat the boss that just beat me, so that dying always points at a next step.
- As a new player, I want stage 1 to start with one tap and a clear picture of what each stage asks for, so that I never feel lost.
- As a player browsing the New category, I want a bright cover and a one-line hook, so that I click the game.
- As the owner, I want a checklist, a measured playtest and a final yes before anything is submitted, so that the second CrazyGames submission is not rejected for quality.

### Acceptance Criteria
- Given a fresh save, when the player clears stage 3, then stage 4 (Frozen Gale, Sleet Serpent) unlocks, and clearing it unlocks stage 5 (Eclipse Peak, Eclipse Colossus); clearing stage 5 shows the all-clear results.
- Given any of the five stages, any seed (300 at nightly strength) with or without the assist, when the scheduler plans the ramp and the boss, then `firstDeadEnd` is null and the boss pruner removes under 5 % of boss spawns.
- Given an average scripted player, when the economy simulation runs all five stages, then the clear takes 10-20 minutes; without buying upgrades the average player needs over 30 minutes while a skilled player still finishes.
- Given the player is below a stage's recommended power, when the stage title and the stage banner show, then they read "Recommended power N / yours M" and "Power M / N"; when the player dies inside the boss, then the results add "Upgrade <name> to Lv <n> to beat <boss>".
- Given the manifest, when `npm run build:portals` and `npm run publish:prep -- neon-rush-stages` run, then both succeed, version is 1.0.0 and the description opens with the character hook.
- Given the playtest, when the owner and 2-3 friends play, then the median session is at least 10 minutes and everyone clears stage 1 within 3 tries; otherwise data is tuned and the test repeated.

### Assumptions, Constraints, and Scope Boundaries
- In scope: stages 4-5 (data, two bosses, strings, looks), upgrade-gated progression (`stagePower`, title and banner text, results hook, economy simulation), store presence (covers, preview videos, description, art polish), the pre-submission gate and the submission hand-off.
- Out of scope: 3D art, new audio assets, leaderboards (G10: 0 of 70 New-category games have them), in-app purchases (3 of 70), new boss pattern kinds or fall-speed changes (speed is already flat from clock 116 s), any database, any change to `games/dodge-drop`.
- Fairness is untouched: upgrades only make the player sturdier and never alter spawns; every stage stays clearable at power 0 by a skilled player (the simulation asserts at least a 10 % try chance per stage).
- Numbers chosen here are first guesses stored as data (see "Open questions / tuning"); the simulation and the owner playtest, not these numbers, are the arbiter.
- Version `0.1.x` until Task 68; `1.0.0` is the first CrazyGames submission. Submit is clicked by the owner only; Claude stops before it (`/publish-crazygames neon-rush-stages`).
- Pre-push hook runs `npm run typecheck && npm test && npm run test:smoke` (`docs/ci.md`); this plan pushes once, at Task 69.
- A rejected CrazyGames game is resubmitted as a NEW submission; this game is new (the 2.8.4 Neon Rush rejection of 2026-11-23 does not apply to it).

## Architecture Review

### Reusable components and similar implementations
- Stage engine (parent plan): `stages.ts` (Task 8: `StageDef`, `STAGES`, `phaseAt`, `eventsBetween`), `bossScript.ts` (Task 7: `BossDef`, `BOSSES`, `planPattern`), `schedule.ts` stage mode (Task 9) and its `for (const st of STAGES)` property loops, `stageBanners.ts` (Task 11), `stageSave.ts` (Task 12), `stageProgress.ts` (Task 10), `stageLook.ts` (Task 26), `bossArt.ts` (Tasks 23, 28), `almostThere.ts` (Task 31), `titleExtras.ts` chips (Task 33), `results.ts` (Task 34), strings (Tasks 17, 32).
- Economy: `workshop.ts` (`UPGRADE_IDS`, `maxLevel`, `nextCost`, `upgradeCost` 15 / 24 / 38 / 61 / 98), `economy.ts` (`coinsForRun`), `progression.ts` (`runCoins`), `settle.ts` (`settleRun`, `nearGoal`).
- Store tooling: `scripts/render-covers.ts` (`store/src/<variant>.svg`), `scripts/store-video.ts` (`store/record.json`), `scripts/build-portals.ts`, `scripts/check-artifact.ts`, `scripts/publish-payload.ts`, `scripts/mark-released.ts`, the checklist `docs/specs/game-platform/checklists/crazygames.md`, the `/publish-crazygames` skill, `e2e/crazygames-viewport.spec.ts` (dodge-drop only, the model for Task 65).

### Gap analysis (CrazyGames New category vs `neon-rush-stages` after the parent plan)

| # | New-category bar (evidence) | After the parent plan | Gap | Fix (task) |
|---|---|---|---|---|
| G1 | Avg play time 10+ min (Basic Launch benchmark) | 3 stages, about 85 / 96 / 100 s, full clear 4.5-5 min incl. retries (spec section 2) | Large | Stages 4-5 (Tasks 41-47); upgrade-gated progression (48-56) |
| G2 | Run -> currency -> upgrade -> run loop in almost every Arcade / Clicker entry (Artemis Space Rocket, Timber Clicker, Fleece Factory) | Stars + Workshop (6 upgrades: shield, shieldStack, startShield, magnet, luck, grazeCharge) exist but are optional; a skilled player never needs them | Medium | Recommended power per stage on title and banner, results hook "Upgrade X to Lv N to beat Boss", stage 4-5 tuned so a fresh plane rarely clears them (48-56) |
| G3 | Bright, saturated, character-centred covers; CTR is a Basic Launch metric | `cover.svg` placeholder; Task 36 makes a cover but no CTR brief | Medium | Cover brief and 3 store sizes (61), new preview videos (62) |
| G4 | Coherent, polished look; 3D 36 of 70, 2D 14, pixel 8, polished 2D is accepted (Fleece Factory 9.2, Button Bounty 8.5) | Procedural 2D neon, dark palettes | Medium | Brighter palettes (59), boss expressions and late-boss art (57, 58), clear bursts and coin fly (60) |
| G5 | Description opens with a one-line character / story hook | "Fly a chubby little plane..." (feature list) | Small | Rewrite `game.json` description and instructions en + zh-TW (63) |
| G6 | Both orientations or landscape (portrait-only 6 of 70) | `orientation: any`, layout Task 35 | None | Verify (65) |
| G7 | Mobile + SDK progress save (64 of 70 Android, 70 of 70 save) | touch, tilt, `progressSave: sdk` path in the kit | None | Manifest store block (64), reload spec (65) |
| G8 | Onboarding: land in gameplay in at most 1 click, visual control hint | Title tap -> play; `onboarding.ts` hand-sweep tutorial (at most 2 runs) | None | Verify (65) |
| G9 | Hand review: no crashes, 800x450 legible, 144 Hz consistent, load under 10 s, build under 20 MB | `docs/specs/game-platform/checklists/crazygames.md` + `check-artifact` | None (process) | Checklist run (66) |
| G10 | Leaderboards 0 of 70, IAP 3 of 70 | none | None | Out of scope |

### Affected layers and key data flow
1. Data: `bossScript.BOSSES` (+2) and `stages.STAGES` (+2) feed the scheduler, `phaseAt`, `barState`, `bannerAt`, `stageSave` (MAX = `STAGES.length`), strings, looks and the title chips.
2. Power: `workshop` save -> `playerPower(w)` vs `recommendedPower(stage)` -> title line (`titleExtras`), banner line (`PlayScene` grace banner), `almostThere({workshop})` -> `Hook{kind:'power'}` -> `results.ts` line via `hookLine(t, h, upgradeName, bossName)`.
3. Economy: `economySim.simulate` mirrors `coinsForRun`, `clearCoins`, `upgradeCost` and the greedy shopping of a player; it reads only exported pure values.
4. Store: `store/src/*.svg` -> `npm run covers`; `store/record.json` -> `npm run store-video`; `game.json` -> `publish:prep` -> `/publish-crazygames`.

### Mermaid user journey
```mermaid
journey
  title Neon Rush: Storm Bosses, from first flight to Stage 5 and the store
  section First minutes
    Open the game, one tap, Stage 1 starts: 5: Player
    Beat Stormling, Stage 2 unlocks: 5: Player
  section The upgrade loop
    Die to Gloom Whale, results say Upgrade Shield Stack to Lv 2 to beat Gloom Whale: 4: Player
    Spend star coins in the Workshop, banner reads Power 6 / 6: 4: Player
    Retry free and clear the boss: 5: Player
  section The late game
    Stage 3 Thunder Fields clears at power 14: 4: Player
    Stage 4 Sleet Serpent takes 3-4 tries and 2-3 upgrades: 3: Player
    Stage 5 Eclipse Colossus with fences and pincers: 3: Player
    All stages clear in a 10-20 minute session: 5: Player
  section Store and release
    Owner reviews the bright cover and preview videos: 5: Owner
    Playtest gate with friends, median session at least 10 min: 4: Owner, Friends
    Owner clicks Submit on CrazyGames: 5: Owner
```

### Exact file paths that will likely change
- New in `games/neon-rush-stages/src/`: `chipLayout.ts`, `stagePower.ts`, `economySim.ts`, `bossMood.ts` (+ colocated `*.test.ts`, `stringsPower.test.ts`).
- Modified in `games/neon-rush-stages/src/`: `stages.ts`, `bossScript.ts`, `stageLook.ts`, `bossArt.ts`, `almostThere.ts`, `strings.ts`, `titleExtras.ts`, `PlayScene.ts`, `results.ts`, and the tests `stages.test.ts`, `scheduleStage.test.ts`, `stageSave.test.ts`, `bossScript.test.ts`, `stageLook.test.ts`, `stringsStages.test.ts`, `stringsMeta.test.ts`, `almostThere.test.ts`, `identity.test.ts`.
- Game config and store: `games/neon-rush-stages/game.json`, `games/neon-rush-stages/public/cover.svg`, `games/neon-rush-stages/store/src/{landscape,portrait,square}.svg`, `games/neon-rush-stages/store/*.png`, `games/neon-rush-stages/store/record.json`.
- e2e: `e2e/neon-rush-stages.spec.ts`, new `e2e/neon-rush-stages-viewport.spec.ts`, `package.json` (`test:smoke`).
- Docs: `docs/specs/neon-rush-stages/release-notes.md`, `docs/STATUS.md`, this plan.

---

## Implementation Steps

### Phase P1: Stages 4 and 5 (data, two bosses, looks, strings, fairness) - closes G1 (length)

Goal of the phase: five stages exist as data on the stage engine, the title fits five chips in both orientations, a way through always remains for every stage with and without the assist, bosses are pruned under 5 %, the unlock chain runs 1 to 5, and a fresh agent confirms at nightly strength. Task order keeps every commit green: strings, looks and boss data land before the rows that use them, and the one task that adds the rows (45) also corrects the three assertions of the parent plan that hard-code three stages.

#### Task 41: Title chip layout that fits five stage chips (pure layout, both orientations)
**Goal:** Prove five stage chips fit the 720 px portrait field (a row of 3 and a centred row of 2) and the landscape left column without any chip overlapping another chip or its medal pip, while three chips keep the exact first-release positions.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/chipLayout.ts`
- Test: `games/neon-rush-stages/src/chipLayout.test.ts`
- Modify: `games/neon-rush-stages/src/titleExtras.ts` (use the layout; written by existing Task 33)
- Modify: `e2e/neon-rush-stages.spec.ts` (make the chip test independent of the stage count)

**RED - Write Failing Test**
Context: the title chips are drawn by existing Task 33 with `chipCx`/`chipCy` hard-wired for three chips (`ctx.width / 2 + (i - 1) * 190`). Five chips would run off the 720 px field, so the positions move into a pure function first.
```ts
// games/neon-rush-stages/src/chipLayout.test.ts
import { describe, expect, it } from 'vitest';
import { CHIP_SIZE, PIP_DROP, chipLayout, chipsBottom, type ChipAnchors } from './chipLayout.ts';

const A = (land: boolean): ChipAnchors => ({ land, width: 720, rowY: 560, leftCx: 300, gridY: 400 });
type Rect = { l: number; r: number; t: number; b: number };
const chipRect = (x: number, y: number, land: boolean): Rect => {
  const s = land ? CHIP_SIZE.landscape : CHIP_SIZE.portrait;
  return { l: x - s.w / 2, r: x + s.w / 2, t: y - s.h / 2, b: y + s.h / 2 };
};
const pipRect = (x: number, y: number, land: boolean): Rect => {
  const d = land ? PIP_DROP.landscape : PIP_DROP.portrait;
  return { l: x - 7, r: x + 7, t: y + d - 7, b: y + d + 7 };
};
const hit = (a: Rect, b: Rect): boolean => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

describe('chipLayout', () => {
  it('three chips keep the first-release row: centre -190, 0, +190 on one line', () => {
    expect(chipLayout(3, A(false))).toEqual([{ x: 170, y: 560 }, { x: 360, y: 560 }, { x: 550, y: 560 }]);
  });
  it('five chips in portrait: a row of 3 and a centred row of 2, all inside the 720 px field', () => {
    const s = chipLayout(5, A(false));
    expect(s.map((p) => p.y)).toEqual([560, 560, 560, 632, 632]);
    expect([s[3]!.x, s[4]!.x]).toEqual([265, 455]);
    for (const p of s) {
      expect(p.x - CHIP_SIZE.portrait.w / 2).toBeGreaterThanOrEqual(0);
      expect(p.x + CHIP_SIZE.portrait.w / 2).toBeLessThanOrEqual(720);
    }
  });
  it('landscape: two columns, five chips make three rows 84 px apart', () => {
    const s = chipLayout(5, A(true));
    expect(s.map((p) => p.x)).toEqual([194, 406, 194, 406, 194]);
    expect(s.map((p) => p.y)).toEqual([400, 400, 484, 484, 568]);
  });
  for (const land of [false, true]) {
    for (const count of [1, 2, 3, 4, 5]) {
      it(`no chip overlaps another chip or a medal pip (${land ? 'landscape' : 'portrait'}, ${count} chips)`, () => {
        const s = chipLayout(count, A(land));
        for (let i = 0; i < s.length; i++) {
          for (let j = 0; j < s.length; j++) {
            if (i === j) continue;
            expect(hit(chipRect(s[i]!.x, s[i]!.y, land), chipRect(s[j]!.x, s[j]!.y, land)), `chip ${i} vs chip ${j}`).toBe(false);
            expect(hit(pipRect(s[i]!.x, s[i]!.y, land), chipRect(s[j]!.x, s[j]!.y, land)), `pip ${i} vs chip ${j}`).toBe(false);
          }
        }
      });
    }
  }
  it('chipsBottom sits below every chip and every pip, for the line drawn under the chips', () => {
    for (const land of [false, true]) {
      const s = chipLayout(5, A(land));
      const bottom = chipsBottom(5, A(land));
      for (const p of s) {
        expect(chipRect(p.x, p.y, land).b).toBeLessThan(bottom);
        expect(pipRect(p.x, p.y, land).b).toBeLessThan(bottom);
      }
    }
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/chipLayout.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./chipLayout.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
Create `games/neon-rush-stages/src/chipLayout.ts`:
```ts
export interface ChipSpot { x: number; y: number }
export interface ChipAnchors {
  land: boolean;
  /** Logical width of the title scene (720 in portrait). */
  width: number;
  /** Portrait: y of the first chip row. */
  rowY: number;
  /** Landscape: x centre of the left column. */
  leftCx: number;
  /** Landscape: y of the first grid row. */
  gridY: number;
}

export const CHIP_SIZE = { portrait: { w: 170, h: 46 }, landscape: { w: 204, h: 62 } } as const;
/** Medal pip centre sits this far under a chip centre (the pip has a radius of 7). */
export const PIP_DROP = { portrait: 32, landscape: 40 } as const;
export const PORTRAIT_PER_ROW = 3;
export const PORTRAIT_X_STEP = 190;
/** 72 px: chip half-height 23 + pip (32 + 7) + 10 px air before the next row. */
export const PORTRAIT_ROW_GAP = 72;
export const LANDSCAPE_COL_OFFSET = 106;
/** 84 px: chip half-height 31 + pip (40 + 7) + 6 px air before the next row. */
export const LANDSCAPE_ROW_GAP = 84;

/** Centre of every stage chip. Portrait: rows of up to 3, each row centred. Landscape: two columns. */
export function chipLayout(count: number, a: ChipAnchors): ChipSpot[] {
  const out: ChipSpot[] = [];
  for (let i = 0; i < count; i++) {
    if (a.land) {
      const x = a.leftCx + (i % 2 === 0 ? -LANDSCAPE_COL_OFFSET : LANDSCAPE_COL_OFFSET);
      out.push({ x, y: a.gridY + Math.floor(i / 2) * LANDSCAPE_ROW_GAP });
    } else {
      const row = Math.floor(i / PORTRAIT_PER_ROW);
      const inRow = Math.min(PORTRAIT_PER_ROW, count - row * PORTRAIT_PER_ROW);
      const j = i - row * PORTRAIT_PER_ROW;
      out.push({ x: a.width / 2 + (j - (inRow - 1) / 2) * PORTRAIT_X_STEP, y: a.rowY + row * PORTRAIT_ROW_GAP });
    }
  }
  return out;
}

/** y just below the last chip row including its pip: where a line under the chips may start. */
export function chipsBottom(count: number, a: ChipAnchors): number {
  const first = a.land ? a.gridY : a.rowY;
  if (count <= 0) return first;
  const rows = a.land ? Math.ceil(count / 2) : Math.ceil(count / PORTRAIT_PER_ROW);
  const gap = a.land ? LANDSCAPE_ROW_GAP : PORTRAIT_ROW_GAP;
  const size = a.land ? CHIP_SIZE.landscape : CHIP_SIZE.portrait;
  const drop = a.land ? PIP_DROP.landscape : PIP_DROP.portrait;
  return first + (rows - 1) * gap + Math.max(size.h / 2, drop + 7) + 6;
}
```
Wire it into `titleExtras.ts` (the render block written by Task 33): replace the two lines `const chipCx = ...` and `const chipCy = ...` with
```ts
    const anchors: ChipAnchors = { land, width: ctx.width, rowY: ctx.below + 24, leftCx, gridY: ctx.extrasTop + 76 + 3 * 72 + 56 };
    const spots = chipLayout(STAGES.length, anchors);
    const chipCx = (i: number): number => spots[i]!.x;
    const chipCy = (i: number): number => spots[i]!.y;
```
and replace the medal-pip offset `chipCy(i) + (land ? 40 : 32)` with `chipCy(i) + (land ? PIP_DROP.landscape : PIP_DROP.portrait)`; add `import { PIP_DROP, chipLayout, type ChipAnchors } from './chipLayout.ts';`.

Make the e2e chip test (written by Task 33) independent of the stage count, so it stays green when Task 45 adds the rows. In `e2e/neon-rush-stages.spec.ts` add `import { STAGES } from '../games/neon-rush-stages/src/stages.ts';` at the top and replace
`await page.waitForFunction(() => (window as unknown as { __ddTitle?: { chips?: unknown[] } }).__ddTitle?.chips?.length === 3);`
with
`await page.waitForFunction((n) => (window as unknown as { __ddTitle?: { chips?: unknown[] } }).__ddTitle?.chips?.length === n, STAGES.length);`
and replace `expect(t.chips.map((c) => c.locked)).toEqual([false, false, true]);` with `expect(t.chips.map((c) => c.locked)).toEqual(STAGES.map((s) => s.n > 2));`.

Why these numbers (tunable data): row gaps 72 / 84 px come from chip height + pip + air so rows never touch the pip above (the test enforces it); a row of 3 keeps the first-release look for stages 1-3.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/chipLayout.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "title stage chips"`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- All chipLayout tests pass (4 named tests plus 10 generated overlap tests); the Task 33 e2e test still passes with 3 chips.
- `npm run typecheck` reports 0 errors.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; keep `spots` computed once per `render()` call.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/chipLayout.test.ts && npm run typecheck && npx playwright test e2e/neon-rush-stages.spec.ts -g "title stage chips"`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/chipLayout.ts games/neon-rush-stages/src/chipLayout.test.ts games/neon-rush-stages/src/titleExtras.ts e2e/neon-rush-stages.spec.ts && git commit -m "feat(neon-rush-stages): ✨ title chip layout that fits five stages" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 42: Strings for stages 4-5 and their bosses (en + zh-TW)
**Goal:** Prove every name stages 4 and 5 and their two bosses need exists in both languages, before any stage or boss data refers to them.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/strings.ts`
- Test: `games/neon-rush-stages/src/stringsStages.test.ts` (created by existing Task 17)

**RED - Write Failing Test**
Context: existing Task 17 test checks `STAGES.map(...)` and `Object.values(BOSSES)` keys, so it would only start failing after the data exists. This task adds the keys first (explicit list), so the data tasks that follow never leave a red suite.
In `stringsStages.test.ts` append to the `KEYS` array (keep every existing entry):
```ts
  'stage.4.name', 'stage.5.name', 'boss.sleetSerpent', 'boss.eclipseColossus',
```
and add inside `describe('stage strings', ...)`:
```ts
  it('stage 4-5 and late boss names are real translations, not copies of the English text', () => {
    for (const k of ['stage.4.name', 'stage.5.name', 'boss.sleetSerpent', 'boss.eclipseColossus']) {
      expect(strings['zh-TW']![k], k).not.toBe(strings.en![k]);
    }
  });
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stringsStages.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `en stage.4.name` (and the other three keys) expected undefined to be truthy
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `strings.ts`, inside the `// stages and bosses` group of `en:` add
```ts
    'stage.4.name': 'Frozen Gale',
    'stage.5.name': 'Eclipse Peak',
    'boss.sleetSerpent': 'Sleet Serpent',
    'boss.eclipseColossus': 'Eclipse Colossus',
```
and of `'zh-TW':`
```ts
    'stage.4.name': '冰霜氣旋',
    'stage.5.name': '日蝕之巔',
    'boss.sleetSerpent': '冰霰蛇',
    'boss.eclipseColossus': '日蝕巨靈',
```
Names are original (no existing-game or film IP): a sleet-spitting cloud serpent and a giant cloud that wears an eclipse halo.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Keep the four keys inside the existing `// stages and bosses` group in both languages.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsStages.test.ts && git commit -m "feat(neon-rush-stages): ✨ names for stages 4-5 and their bosses (en + zh-TW)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 43: Two more stage looks: frost and eclipse
**Goal:** Prove the look table has five entries with five distinct tints, frost is a bright cold tint, eclipse is a dark violet tint with lightning, and neither hides the clouds.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/stages.ts` (type union only)
- Modify: `games/neon-rush-stages/src/stageLook.ts`
- Test: `games/neon-rush-stages/src/stageLook.test.ts` (created by existing Task 26)

**RED - Write Failing Test**
Context: `StageLook` is the union in existing Task 8 and `STAGE_LOOK` is a `Record<StageLook, LookSpec>` (existing Task 26), so the union and the table must grow together to keep `npm run typecheck` green.
In `stageLook.test.ts` add `LookSpec` to the import from `./stageLook.ts` and append:
```ts
describe('looks for stages 4 and 5', () => {
  it('the table has five looks', () => {
    expect(Object.keys(STAGE_LOOK).sort()).toEqual(['dusk', 'eclipse', 'frost', 'night', 'storm']);
  });
  it('frost is a bright cold tint, eclipse a dark violet tint with lightning; both keep the clouds visible', () => {
    const looks = STAGE_LOOK as Record<string, LookSpec>;
    expect(looks.frost?.tintAlpha).toBeGreaterThan(0);
    expect(looks.frost?.lightning).toBe(false);
    expect(looks.eclipse?.lightning).toBe(true);
    for (const k of ['frost', 'eclipse']) expect(looks[k]!.tintAlpha).toBeLessThanOrEqual(0.4);
  });
  it('all five tints are distinct', () => {
    expect(new Set(Object.values(STAGE_LOOK).map((l) => l.tint)).size).toBe(5);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: the sorted keys are `["dusk","night","storm"]` instead of five names (frost and eclipse missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `stages.ts` change the union to
```ts
export type StageLook = 'night' | 'dusk' | 'storm' | 'frost' | 'eclipse';
```
In `stageLook.ts` add to `STAGE_LOOK`:
```ts
  frost: { tint: 0x8fe3ff, tintAlpha: 0.16, lightning: false },
  eclipse: { tint: 0x4a1a5e, tintAlpha: 0.30, lightning: true },
```
Why these numbers: frost is a light icy cyan at 0.16 (stage 2's warm dusk is 0.14, so the cold look reads as a brighter sky, not a darker one); eclipse is deep violet at 0.30 (stage 3 storm is 0.28), the darkest look, kept under the 0.4 cap that protects cloud visibility. Both are data; Task 59 may brighten them after screenshots.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/stages.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` reports 0 errors (the `Record<StageLook, ...>` table is exhaustive).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/stages.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stages.ts games/neon-rush-stages/src/stageLook.ts games/neon-rush-stages/src/stageLook.test.ts && git commit -m "feat(neon-rush-stages): ✨ frost and eclipse stage looks" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 44: Two late bosses: Sleet Serpent (stage 4) and Eclipse Colossus (stage 5)
**Goal:** Prove the boss table has five bosses, the two new ones are 45 s and 54 s long with 3 phases each, use only generators `planPattern` can produce, open phase 1 without a rest and phases 2-3 with the 1.2 s calm, and are harder than Gloom Whale.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/bossScript.ts`
- Modify: `games/neon-rush-stages/src/bossArt.ts` (data entries only, so `Record<BossId, BossLook>` still typechecks; the real art is Task 58)
- Test: `games/neon-rush-stages/src/bossScript.test.ts` (created by existing Task 7)

**RED - Write Failing Test**
Context: `BossDef`, `BOSSES`, `planPattern`, `bossLength` come from existing Task 7; the pattern ids are the five wave kinds plus `pincer` and `fence`. Per the spec, bosses 4-5 are data only: no new pattern kinds.
Append to `bossScript.test.ts`:
```ts
describe('late bosses (stages 4 and 5)', () => {
  const late = [BOSSES.sleetSerpent, BOSSES.eclipseColossus];
  it('both exist', () => {
    expect(late.every(Boolean)).toBe(true);
    expect(Object.keys(BOSSES)).toHaveLength(5);
  });
  it('lengths: Sleet Serpent 45 s (15/15/15), Eclipse Colossus 54 s (15/18/21)', () => {
    expect(late.every(Boolean)).toBe(true);
    expect(late.map(bossLength)).toEqual([45, 54]);
    expect(late.map((b) => b.phases.map((p) => p.len))).toEqual([[15, 15, 15], [15, 18, 21]]);
  });
  it('they are at least as fast as Gloom Whale, and the final boss is the fastest of all', () => {
    expect(late.every(Boolean)).toBe(true);
    for (const b of late) expect(b.speedMul).toBeGreaterThanOrEqual(BOSSES.gloomWhale.speedMul);
    expect(BOSSES.eclipseColossus.speedMul).toBeGreaterThan(BOSSES.sleetSerpent.speedMul);
    for (const b of Object.values(BOSSES)) expect(b.speedMul).toBeLessThan(1); // a boss is always gentler than the ramp it follows
  });
  it('phase 1 has no rest; phases 2 and 3 open with the 1.2 s calm', () => {
    expect(late.every(Boolean)).toBe(true);
    for (const b of late) expect(b.phases.map((p) => p.rest)).toEqual([0, 1.2, 1.2]);
  });
  it('every pattern they use can be planned, and they lean on pincers and fences more than Stormling does', () => {
    expect(late.every(Boolean)).toBe(true);
    const heavy = (b: typeof BOSSES.stormling): number => b.phases.flatMap((p) => p.patterns).filter((id) => id === 'pincer' || id === 'fence').length;
    for (const b of late) {
      for (const p of b.phases) {
        for (const id of p.patterns) expect(planPattern(id, 250, mulberry32(3), W, undefined, 1).spawns.length, `${b.id} ${id}`).toBeGreaterThan(0);
      }
      expect(heavy(b)).toBeGreaterThan(heavy(BOSSES.stormling));
    }
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/bossScript.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expected false to be true` on `late.every(Boolean)` (the two bosses are undefined); the Task 7 tests still pass
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `bossScript.ts` extend the id union and the table:
```ts
export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan' | 'sleetSerpent' | 'eclipseColossus';
```
```ts
  sleetSerpent: {
    id: 'sleetSerpent', speedMul: 0.9,
    phases: [
      { len: 15, rest: 0, patterns: ['rainHeavy', 'stairs', 'zigzag', 'rainHeavy'] },
      { len: 15, rest: 1.2, patterns: ['pincer', 'fence', 'zigzag', 'wall'] },
      { len: 15, rest: 1.2, patterns: ['fence', 'pincer', 'wall', 'pincer', 'rainHeavy'] },
    ],
  },
  eclipseColossus: {
    id: 'eclipseColossus', speedMul: 0.92,
    phases: [
      { len: 15, rest: 0, patterns: ['fence', 'stairs', 'pincer', 'fence'] },
      { len: 18, rest: 1.2, patterns: ['pincer', 'fence', 'pincer', 'zigzag'] },
      { len: 21, rest: 1.2, patterns: ['pincer', 'fence', 'wall', 'pincer', 'fence', 'rainHeavy'] },
    ],
  },
```
In `bossArt.ts` add the two rows to `BOSS_LOOKS` (neutral placeholders; Task 58 adds each boss's signature feature and the expressions):
```ts
  sleetSerpent: { id: 'sleetSerpent', w: 380, h: 170, body: 0xbfe9ff, shade: 0x7fb6dd, eye: 0xffffff, crown: false, fin: false, sway: 30 },
  eclipseColossus: { id: 'eclipseColossus', w: 360, h: 240, body: 0x5a2f6e, shade: 0x341a47, eye: 0xff6a5c, crown: true, fin: false, sway: 0 },
```
(`sway` is the field existing Task 28 added; if the executing repo's `BossLook` has no `sway`, drop it from these two rows.)
Why these numbers (tunable data, first guess): speedMul 0.9 / 0.92 sits just above Gloom Whale (0.9) and below 1 so the pruner and authored lanes keep the same headroom as stage 3 (0.85-0.9); 45 s and 54 s extend the existing 30/36/45 progression, and 15/18/21 puts both phase banners (385 s and 403 s) clear of the surges at 390 s and 420 s (Task 45 tests this); patterns are the Task 7 generators only, with `fence`/`pincer` weight rising per boss (Stormling 1 of 9 entries, Sleet Serpent 5 of 13, Eclipse Colossus 10 of 14).
If Task 45's fairness suite later fails on a boss, tune in this order: lower `speedMul` by 0.05, replace one `pincer` by `wall` in the failing phase, drop one `fence`. Never touch the validator or the tests.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/stringsStages.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` reports 0 errors (`BOSS_LOOKS` and `BOSSES` are exhaustive over `BossId`).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/waves.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/bossScript.ts games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/bossArt.ts && git commit -m "feat(neon-rush-stages): ✨ Sleet Serpent and Eclipse Colossus boss scripts" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 45: Stage 4 and 5 rows with every guard: windows, events, fairness, pruner, unlock chain
**Goal:** Prove the stage table has five stages with the intended clock windows and surge placement, every ramp and boss of stages 4-5 keeps a way through for every seed (with and without the assist) with under 5 % boss pruning, the unlock chain runs 1 to 5, and the title still fits.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/stages.ts`
- Test: `games/neon-rush-stages/src/stages.test.ts` (existing Task 8)
- Test: `games/neon-rush-stages/src/scheduleStage.test.ts` (existing Task 9)
- Test: `games/neon-rush-stages/src/stageSave.test.ts` (existing Task 12)

**RED - Write Failing Test**
Context: `STAGES` is the table from existing Task 8; the property loops in Task 9 (`for (const st of STAGES)`), the banner guard in Task 11 and the string/look checks already iterate it, so they extend to the new rows automatically. This task first adds the explicit stage 4-5 tests (and corrects the assertions that hard-code three stages), then the rows.

(a) `stages.test.ts`: change these existing assertions
- `expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3]);` to `[1, 2, 3, 4, 5]` (rename the `it` to "has 5 stages numbered 1..5 with rising start clocks");
- `expect(STAGES.map((s) => s.clockStart)).toEqual([0, 76, 150]);` to `[0, 76, 150, 230, 310]`;
- in "every stage is about 1.5 minutes": `expect(bossLength(s.boss)).toBeLessThanOrEqual(45);` to `54`, and `expect(stageLength(s)).toBeLessThanOrEqual(105);` to `114` (rename: "ramp 55-60 s plus a 30-54 s boss");
- in "bosses grow": `expect(lens[2]).toBeGreaterThanOrEqual(Math.max(...lens));` to `expect(lens[lens.length - 1]).toBeGreaterThanOrEqual(Math.max(...lens));`.
and append:
```ts
describe('stages 4 and 5 (CrazyGames length)', () => {
  it('the table has five stages, each starting before the previous one ends by at most 25 s', () => {
    expect(STAGES).toHaveLength(5);
    for (let i = 1; i < STAGES.length; i++) {
      const gap = stageEndClock(STAGES[i - 1]!) - STAGES[i]!.clockStart;
      expect(gap, `stage ${i + 1}`).toBeGreaterThanOrEqual(-10);
      expect(gap, `stage ${i + 1}`).toBeLessThanOrEqual(25);
    }
  });
  it('stage 4 is 105 s (ramp 60 + Sleet Serpent 45), stage 5 is 114 s (ramp 60 + Eclipse Colossus 54)', () => {
    expect(STAGES).toHaveLength(5);
    expect(STAGES.slice(3).map(stageLength)).toEqual([105, 114]);
    expect(STAGES.slice(3).map((s) => s.boss.id)).toEqual(['sleetSerpent', 'eclipseColossus']);
  });
  it('the ramps hold the intended surges (4: 240 and 270, 5: 330 and 360)', () => {
    expect(STAGES).toHaveLength(5);
    const [s4, s5] = [STAGES[3]!, STAGES[4]!];
    expect(eventsBetween(s4.clockStart, bossStartClock(s4)).map((e) => e.at)).toEqual([240, 270]);
    expect(eventsBetween(s5.clockStart, bossStartClock(s5)).map((e) => e.at)).toEqual([330, 360]);
  });
  it('boss 4 holds authored surges at 300 and 330, boss 5 at 390 and 420', () => {
    expect(STAGES).toHaveLength(5);
    const [s4, s5] = [STAGES[3]!, STAGES[4]!];
    expect(eventsBetween(bossStartClock(s4), stageEndClock(s4)).map((e) => e.at)).toEqual([300, 330]);
    expect(eventsBetween(bossStartClock(s5), stageEndClock(s5)).map((e) => e.at)).toEqual([390, 420]);
  });
  it('every boss, in any stage, gets 8 s of settled speed: no event starts in the 8 s before it', () => {
    for (const s of STAGES) {
      expect(eventsBetween(bossStartClock(s) - 8, bossStartClock(s)), `stage ${s.n}`).toEqual([]);
    }
  });
  it('clouds rise: stage 4 and 5 sway and shoot more than stage 3', () => {
    expect(STAGES).toHaveLength(5);
    const c = STAGES.map((s) => s.clouds);
    expect(c[3]!.drift).toBeGreaterThan(c[2]!.drift);
    expect(c[4]!.drift).toBeGreaterThanOrEqual(c[3]!.drift);
    expect(c[3]!.bolt).toBeGreaterThan(c[2]!.bolt);
    expect(c[4]!.bolt).toBeGreaterThan(c[3]!.bolt);
  });
  it('clear coins rise 30 / 60 / 100 / 150 / 220 and every replay pays less than the first clear', () => {
    expect(STAGES.map((s) => s.firstClearCoins)).toEqual([30, 60, 100, 150, 220]);
    expect(STAGES.map((s) => s.replayCoins)).toEqual([8, 12, 16, 22, 30]);
  });
  it('looks: night, dusk, storm, frost, eclipse', () => {
    expect(STAGES.map((s) => s.look)).toEqual(['night', 'dusk', 'storm', 'frost', 'eclipse']);
  });
});
```
(`stageEndClock`, `stageLength`, `eventsBetween`, `bossStartClock` are already imported by the Task 8 test.)

(b) `scheduleStage.test.ts`: append (the existing per-stage loops then also cover stages 4-5: way through for every seed, assist variant, < 5 % pruning):
```ts
describe('stages 4 and 5 are covered by every property loop above', () => {
  it('the loops iterate five stages', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3, 4, 5]);
  });
  it('stage 4 plans swaying clouds and thunder columns; stage 5 more thunder columns than stage 3', () => {
    expect(STAGES).toHaveLength(5);
    const share = (st: StageDef, key: 'drift' | 'bolt'): number => {
      const all = plan(st, 5);
      return all.filter((s) => Boolean(s[key])).length / all.length;
    };
    expect(share(STAGES[3]!, 'drift')).toBeGreaterThan(0);
    expect(share(STAGES[3]!, 'bolt')).toBeGreaterThan(0);
    expect(share(STAGES[4]!, 'bolt')).toBeGreaterThan(share(STAGES[2]!, 'bolt'));
  });
  it('late boss spawns carry the late speed multipliers', () => {
    expect(STAGES).toHaveLength(5);
    for (const st of STAGES.slice(3)) {
      const boss = plan(st, 6).filter((s) => s.at >= bossStartClock(st));
      expect(boss.length, `stage ${st.n}`).toBeGreaterThan(30);
      expect(boss.every((s) => s.speedMul <= st.boss.speedMul + 1e-9), `stage ${st.n}`).toBe(true);
    }
  });
});
```
(c) `stageSave.test.ts`: change
- in "clamps and drops invalid fields": `expect(s.unlocked).toBe(3);` to `expect(s.unlocked).toBe(STAGES.length);`;
- in "a cleared stage always unlocks the next one": replace the second expectation with `expect(sanitizeStageSave({ unlocked: 1, medals: { 3: 1 } }).unlocked).toBe(4);` and add `expect(sanitizeStageSave({ unlocked: 1, medals: { 5: 1 } }).unlocked).toBe(5);`;
- replace the test "clearing the last stage keeps you on it" with
```ts
  it('clearing the last stage keeps you on it (nothing further to unlock)', () => {
    const last = STAGES.length;
    const base = { ...defaultStageSave(), unlocked: last, selected: last };
    const r = applyStageOutcome(base, { stage: last, cleared: true, shieldBlocks: 0 });
    expect(r.save.selected).toBe(last);
    expect(r.unlockedNext).toBeNull();
  });
  it('the unlock chain runs 1 -> 2 -> 3 -> 4 -> 5 and ends there', () => {
    let s = defaultStageSave();
    const unlocked: Array<number | null> = [];
    for (let n = 1; n <= 5; n++) {
      const r = applyStageOutcome(s, { stage: n, cleared: true, shieldBlocks: 0 });
      unlocked.push(r.unlockedNext);
      s = r.save;
    }
    expect(unlocked).toEqual([2, 3, 4, 5, null]);
    expect(s).toMatchObject({ unlocked: 5, selected: 5 });
  });
  it('dying in stage 5 unlocks nothing and keeps stage 5 selected', () => {
    const base = { ...defaultStageSave(), unlocked: 5, selected: 5 };
    const r = applyStageOutcome(base, { stage: 5, cleared: false, shieldBlocks: 0 });
    expect(r.save).toMatchObject({ unlocked: 5, selected: 5, fails: { 5: 1 } });
  });
```
- append to `describe('clearCoins')`: `it('stage 4 and 5 pay 150 / 220 on a first gold clear plus 20, and 22 / 30 on a replay', () => { expect(clearCoins(STAGES[3]!, 0, 3)).toBe(170); expect(clearCoins(STAGES[4]!, 0, 3)).toBe(240); expect(clearCoins(STAGES[3]!, 3, 3)).toBe(22); expect(clearCoins(STAGES[4]!, 3, 3)).toBe(30); });`

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/stageSave.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: assertion failures only: `expected [1,2,3] to equal [1,2,3,4,5]`, `expected 3 to be 5` (unlock chain, last stage), `STAGES toHaveLength(5)`, `expected 150 ...` (stage rows missing); no import errors
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `stages.ts` append two rows to `STAGES` (after the stage 3 row):
```ts
  { n: 4, clockStart: 230, rampLen: 60, boss: BOSSES.sleetSerpent, look: 'frost', clouds: { drift: 0.3, bolt: 0.15 }, firstClearCoins: 150, replayCoins: 22 },
  { n: 5, clockStart: 310, rampLen: 60, boss: BOSSES.eclipseColossus, look: 'eclipse', clouds: { drift: 0.35, bolt: 0.2 }, firstClearCoins: 220, replayCoins: 30 },
```
Why these numbers (tunable data, one line each):
- `clockStart` 230 / 310: each stage starts 20-25 s before the previous ends (stage 2 and 3 do the same), so the clock never jumps and the surge every 30 s from 180 s falls where designed: stage 4 ramp holds the surges at 240 and 270, its boss (290-335) holds 300 and 330; stage 5 ramp holds 330 and 360, its boss (370-424) holds 390 and 420 (the Task 8 boss-banner guard and the Task 11 banner guard prove no 3-2-1 warning overlaps a banner).
- `rampLen` 60: the upper end of the 55-60 s band, so the late stages are at least as long as stage 2.
- boss 45 s / 54 s: longest-last progression (30/36/45/45/54); total stage length 105 s / 114 s.
- `clouds` 0.30/0.15 and 0.35/0.20: a small step above stage 3 (0.25/0.12) so each late stage adds pressure through swaying clouds and thunder columns, not through speed (speed is already capped from clock 116 s).
- coins 150/22 and 220/30: continue the 30/60/100 curve (first clear roughly 1.5x the one before) so the upgrade shop is affordable on time; Task 55 simulates the whole economy.
If a fairness guard fails on a late stage: follow the ladder in Task 44 (boss `speedMul`, pincer to wall, fewer fences), then lower `clouds.bolt` by 0.05. Never edit `firstDeadEnd`, the pruner or the tests.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/stageBanners.test.ts games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/bossScript.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `scheduleStage.test.ts` runs 5 x (way-through, assist) plus the 5-stage pruner test: `firstDeadEnd` is null for every seed of stages 4 and 5 and boss pruning is under 5 % (the numbers are printed on failure; the Task 9 stage 3 figure was 0.6 %).
- `stageBanners.test.ts` (no banner window overlaps a warning, all five stages) and `stageLook.test.ts` (five distinct tints) pass without edits.
- `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`: the chip test now sees 5 chips; archive screenshots (scratchpad) of the title in portrait 720x1280, landscape 1920x1080 and 800x450 with 5 chips: no chip overlaps the boost strip, plane, missions or Shop button (the owner reviews them; fix by moving the anchors in Task 41, never by shrinking the chips below 170x46 / 204x62).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/stageSave.test.ts && npm run typecheck && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stages.ts games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/stageSave.test.ts && git commit -m "feat(neon-rush-stages): ✨ stages 4 and 5 with fairness, event and unlock guards" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 46: Stage 5 plays to the end (E2E-driven): final boss, all-clear results
**Goal:** Prove through the real game that stage 5 runs ramp, three boss phases and a clear, and that the results flag the campaign as all clear (no next stage, first clear coins paid).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/results.ts` (the `__dd.results` hook object; written by existing Task 34)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts` (helpers `stats`, `warp`, `results`, `waitOver`, `seed`, `ls`, `startRun` exist from existing Tasks 4 and 21):
```ts
test('stage 5: the final boss clears and the results announce that every stage is clear', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0', stages: JSON.stringify({ v: 1, unlocked: 5, selected: 5, medals: { 1: 3, 2: 3, 3: 3, 4: 2 }, fails: {} }) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 5);
  expect((await stats(page)).t).toBeGreaterThanOrEqual(310);
  await warp(page, 61); // the ramp is 60 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'boss');
  await warp(page, 16); // phase 2 starts at boss time 15 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 1);
  await warp(page, 18); // phase 3 starts at boss time 33 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 2);
  await warp(page, 22); // past the 54 s boss
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  const r = await results(page);
  expect(r).toMatchObject({ stage: 5, outcome: 'clear', firstClear: true, unlockedNext: null, allClear: true, primary: 'retry' });
  expect(r.stageCoins).toBeGreaterThanOrEqual(220);
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 5, selected: 5 });
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "stage 5"`

Confirm:
- Test fails (not errors)
- Failure message is expected: `toMatchObject` fails on `allClear: true` (the property is undefined in the results hook); the clock, phases, win and coins steps before it pass
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `results.ts`, in the `__dd.results` hook object (Task 34 added `hooks`, `primary`, `buttons`), add `allClear,` (the local `const allClear = run.outcome === 'clear' && settled.stages.save.selected === run.stage;` from Task 34 already exists):
```ts
      allClear,
```
No game logic changes: stages 4-5 run on the data rows from Task 45.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- The whole `e2e/neon-rush-stages.spec.ts` stays green (stage 1 clear, retry, chips, results, stage 5).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/results.ts && git commit -m "test(neon-rush-stages): ✅ stage 5 final boss and all-clear results" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 47: Independent verification of stages 1-5 at nightly strength
**Goal:** A fresh agent (never the author) proves the five-stage table is fair and green at nightly strength and records the evidence.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none modified (report only; any fix goes back to the author as a new task).

**Procedure:**
Dispatched by the commander to a fresh sonnet agent; the agent must not dispatch further.
1. `npm run typecheck`
2. `PROPERTY_SEEDS=300 npx vitest run games/neon-rush-stages` (all five stages: way through for every seed, assist variants, boss pruning under 5 %, banner and event guards)
3. `npm run test:smoke`
4. `npm run test:rwd` (title chips in both layouts) and `npm run test:site`
5. `git diff --stat bc3a3a6 -- games/dodge-drop` is empty.
6. Report pass/fail counts and the actual output tails. A command blocked by a permission gate means STOP and report BLOCKED; never substitute reading files for running it.

**Confirm:**
- Every command exits 0; zero skipped property seeds; dodge-drop untouched.
- The commander appends the numbers to the Progress log of this plan.


### Phase P2: Upgrades become the way forward - closes G2, helps G1

Goal of the phase: the Workshop collapses into one "power" number that every screen understands. The title and the stage banner show "Recommended power N / yours M"; a death inside a boss while underpowered adds "Upgrade X to Lv N to beat the boss" to the results; and a pure simulation proves the economy keeps the full five-stage clear at 10-20 minutes for an average scripted player, with upgrades as the gate and skill still enough.

#### Task 48: Stage power: playerPower and recommendedPower
**Goal:** Prove the workshop collapses into one "power" number (weighted upgrade levels, clamped, NaN-safe), every stage has a recommended power that never falls, no stage asks for a maxed workshop, and the gap is computed correctly.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stagePower.ts`
- Test: `games/neon-rush-stages/src/stagePower.test.ts`

**RED - Write Failing Test**
Context: `UPGRADE_IDS`, `maxLevel`, `Workshop`, `emptyWorkshop` come from `workshop.ts` (6 upgrades, 5 levels each, Graze Charger 3); `StageDef` and `STAGES` from existing Task 8 plus Task 45.
```ts
// games/neon-rush-stages/src/stagePower.test.ts
import { describe, expect, it } from 'vitest';
import { MAX_POWER, POWER_WEIGHT, RECOMMENDED_POWER, playerPower, powerGap, recommendedPower } from './stagePower.ts';
import { STAGES } from './stages.ts';
import { emptyWorkshop, type Workshop } from './workshop.ts';

const ws = (o: Partial<Workshop> = {}): Workshop => ({ ...emptyWorkshop(), ...o });
const maxed = (): Workshop => ({ shield: 5, shieldStack: 5, startShield: 5, magnet: 5, luck: 5, grazeCharge: 3 });

describe('playerPower', () => {
  it('is 0 for a fresh workshop and MAX_POWER (51) when everything is maxed', () => {
    expect(playerPower(ws())).toBe(0);
    expect(MAX_POWER).toBe(51);
    expect(playerPower(maxed())).toBe(MAX_POWER);
  });
  it('weights the levels: Shield Stack counts 3 per level, Shield and Graze Charger 2, Magnet and Luck 1', () => {
    expect(POWER_WEIGHT).toEqual({ shield: 2, shieldStack: 3, startShield: 2, magnet: 1, luck: 1, grazeCharge: 2 });
    expect(playerPower(ws({ shieldStack: 2 }))).toBe(6);
    expect(playerPower(ws({ shield: 1, grazeCharge: 3 }))).toBe(2 + 6);
  });
  it('clamps levels to each upgrade maximum and survives NaN and negatives', () => {
    expect(playerPower(ws({ grazeCharge: 9 }))).toBe(6);
    expect(playerPower(ws({ shield: Number.NaN, magnet: -4 }))).toBe(0);
  });
});

describe('recommendedPower', () => {
  it('has an entry for every stage, starts at 0 for stage 1 and never falls', () => {
    const rec = STAGES.map((s) => recommendedPower(s));
    expect(rec[0]).toBe(0);
    expect(rec).toEqual([...rec].sort((a, b) => a - b));
    expect(Object.keys(RECOMMENDED_POWER).map(Number)).toEqual(STAGES.map((s) => s.n));
    expect(rec).toEqual([0, 6, 14, 24, 34]);
  });
  it('never asks for more than 70 % of the maximum, so no stage needs a maxed workshop', () => {
    for (const s of STAGES) expect(recommendedPower(s)).toBeLessThanOrEqual(0.7 * MAX_POWER);
  });
  it('accepts a stage or a stage number and answers 0 for an unknown stage', () => {
    expect(recommendedPower(STAGES[3]!)).toBe(recommendedPower(4));
    expect(recommendedPower(99)).toBe(0);
    expect(recommendedPower(Number.NaN)).toBe(0);
  });
});

describe('powerGap', () => {
  it('is the missing power, never negative', () => {
    expect(powerGap(5, ws())).toBe(34);
    expect(powerGap(2, ws({ shield: 3 }))).toBe(0);
    expect(powerGap(1, ws())).toBe(0);
    expect(powerGap(4, ws({ shieldStack: 5 }))).toBe(24 - 15);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stagePower.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
// games/neon-rush-stages/src/stagePower.ts
import type { StageDef } from './stages.ts';
import { UPGRADE_IDS, maxLevel, type UpgradeId, type Workshop } from './workshop.ts';

/**
 * Power points per upgrade level. Tunable data: what each upgrade contributes to surviving a boss.
 * Shield Stack holds more shields at once (3), Shield / Head Start / Graze Charger make a shield arrive sooner or free (2),
 * Magnet and Lucky Stars only help pickups (1).
 */
export const POWER_WEIGHT: Readonly<Record<UpgradeId, number>> = {
  shield: 2, shieldStack: 3, startShield: 2, magnet: 1, luck: 1, grazeCharge: 2,
};

/** Power of a fully upgraded workshop: 10 + 15 + 10 + 5 + 5 + 6 = 51. */
export const MAX_POWER = UPGRADE_IDS.reduce((sum, id) => sum + POWER_WEIGHT[id] * maxLevel(id), 0);

/**
 * Recommended power per stage number. Tunable data: stage 1 needs nothing, 2 about two shield levels, 3 about a quarter,
 * 4 about half, 5 about two thirds of a maxed workshop (never more than 70 %, so skill still decides).
 */
export const RECOMMENDED_POWER: Readonly<Record<number, number>> = { 1: 0, 2: 6, 3: 14, 4: 24, 5: 34 };

export function levelOf(w: Workshop, id: UpgradeId): number {
  const v = w[id];
  return Number.isFinite(v) ? Math.min(maxLevel(id), Math.max(0, Math.floor(v))) : 0;
}

export function playerPower(w: Workshop): number {
  return UPGRADE_IDS.reduce((sum, id) => sum + POWER_WEIGHT[id] * levelOf(w, id), 0);
}

export function recommendedPower(stage: StageDef | number): number {
  const n = typeof stage === 'number' ? stage : stage.n;
  return RECOMMENDED_POWER[n] ?? 0;
}

/** Power still missing for `stage`, never negative. */
export function powerGap(stage: StageDef | number, w: Workshop): number {
  return Math.max(0, recommendedPower(stage) - playerPower(w));
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; `levelOf` is exported because Task 49 reuses the clamp.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stagePower.ts games/neon-rush-stages/src/stagePower.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage power from workshop levels" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 49: Upgrade advice: which upgrade to buy to close the power gap
**Goal:** Prove the advice names the upgrade with the best power per star coin for its next level, aims at the smallest level (at most 3 steps) that closes the gap, prices the whole step, and is null when there is no gap or nothing left to buy.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/stagePower.ts`
- Test: `games/neon-rush-stages/src/stagePower.test.ts`

**RED - Write Failing Test**
Append to `stagePower.test.ts` (add `upgradeAdvice` and `ADVICE_MAX_STEPS` to the import from `./stagePower.ts`). `upgradeCost(n)` is `round(15 * 1.6^(n-1))` = 15, 24, 38, 61, 98.
```ts
describe('upgradeAdvice', () => {
  it('a fresh workshop: Shield Stack (3 power for 15 coins) is the best buy; it aims at the level that closes the gap', () => {
    expect(upgradeAdvice(ws(), 2)).toEqual({ id: 'shieldStack', toLevel: 2, cost: 15 + 24, gain: 6 });
  });
  it('never advises more than 3 levels at once, even for a huge gap', () => {
    expect(ADVICE_MAX_STEPS).toBe(3);
    expect(upgradeAdvice(ws(), 5)).toEqual({ id: 'shieldStack', toLevel: 3, cost: 15 + 24 + 38, gain: 9 });
  });
  it('picks by power per coin of the NEXT level: an expensive Shield Stack level (61) loses to a cheap Shield level (15)', () => {
    expect(upgradeAdvice(ws({ shieldStack: 3 }), 5)).toMatchObject({ id: 'shield', toLevel: 3 });
  });
  it('ties go to the first upgrade in the workshop order', () => {
    expect(upgradeAdvice(ws({ shieldStack: 5 }), 4)).toEqual({ id: 'shield', toLevel: 3, cost: 15 + 24 + 38, gain: 6 });
  });
  it('is null when the gap is closed (also with a maxed workshop) or the stage asks for nothing', () => {
    expect(upgradeAdvice(ws({ shield: 3 }), 2)).toBeNull();
    expect(upgradeAdvice(ws(), 1)).toBeNull();
    expect(upgradeAdvice({ shield: 5, shieldStack: 5, startShield: 5, magnet: 5, luck: 5, grazeCharge: 3 }, 5)).toBeNull();
  });
  it('Graze Charger stops at its own maximum of 3', () => {
    // power 15 + 10 + 4 = 29 against 34: gap 5; the best next level left is Graze Charger 1 (2 power for 15 coins)
    expect(upgradeAdvice(ws({ shieldStack: 5, shield: 5, startShield: 2 }), 5)).toEqual({ id: 'grazeCharge', toLevel: 3, cost: 15 + 24 + 38, gain: 6 });
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `upgradeAdvice is not a function` (undefined export)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
Append to `stagePower.ts` :
```ts
import { nextCost, upgradeCost } from './workshop.ts'; // merge into the existing workshop import

export const ADVICE_MAX_STEPS = 3;

export interface UpgradeAdvice {
  id: UpgradeId;
  /** Level to reach (at most ADVICE_MAX_STEPS above the current one, never above the upgrade maximum). */
  toLevel: number;
  /** Star coins for all levels from the current one to `toLevel`. */
  cost: number;
  /** Power gained by buying them. */
  gain: number;
}

/**
 * The upgrade to buy to close the power gap for `stage`: best power per coin of its next level (ties: workshop order),
 * aimed at the smallest level that closes the gap, at most ADVICE_MAX_STEPS levels ahead. Null without a gap or without anything to buy.
 */
export function upgradeAdvice(w: Workshop, stage: StageDef | number): UpgradeAdvice | null {
  const gap = powerGap(stage, w);
  if (gap <= 0) return null;
  let best: { id: UpgradeId; eff: number } | null = null;
  for (const id of UPGRADE_IDS) {
    const c = nextCost(levelOf(w, id), maxLevel(id));
    if (c === null) continue;
    const eff = POWER_WEIGHT[id] / c;
    if (best === null || eff > best.eff) best = { id, eff };
  }
  if (best === null) return null;
  const id = best.id;
  const from = levelOf(w, id);
  const cap = Math.min(maxLevel(id), from + ADVICE_MAX_STEPS);
  let to = from + 1;
  while (to < cap && POWER_WEIGHT[id] * (to - from) < gap) to++;
  let cost = 0;
  for (let n = from + 1; n <= to; n++) cost += upgradeCost(n);
  return { id, toLevel: to, cost, gain: POWER_WEIGHT[id] * (to - from) };
}
```
Why 3 steps: advice must stay actionable in one visit to the Workshop (3 levels cost at most 15 + 24 + 38 = 77 coins at the start); a 4th step costs 61 coins on its own.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; the candidate loop and the step loop stay separate so each reads on its own.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/workshop.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stagePower.ts games/neon-rush-stages/src/stagePower.test.ts && git commit -m "feat(neon-rush-stages): ✨ upgrade advice for closing the power gap" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 50: Power text and strings (title line, banner line, results hook) in both languages
**Goal:** Prove the title and banner power line is built from the stage and the workshop (nothing for stage 1, "low" flag when underpowered) and that every new string exists in en and zh-TW and formats without leftover braces.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/stagePower.ts`
- Modify: `games/neon-rush-stages/src/strings.ts`
- Test: `games/neon-rush-stages/src/stagePower.test.ts`
- Create: `games/neon-rush-stages/src/stringsPower.test.ts`

**RED - Write Failing Test**
Append to `stagePower.test.ts` (add `powerLine` to the import):
```ts
describe('powerLine', () => {
  const t = (k: string): string => ({
    powerRec: 'Recommended power {rec} / yours {have}', powerShort: 'Power {have} / {rec}',
  } as Record<string, string>)[k] ?? k;
  it('is null for stage 1 (it asks for nothing)', () => {
    expect(powerLine(t, 1, ws())).toBeNull();
  });
  it('title wording, flagged low while underpowered', () => {
    expect(powerLine(t, 4, ws({ shield: 2 }))).toEqual({ text: 'Recommended power 24 / yours 4', low: true });
  });
  it('banner wording, not low once the recommendation is met', () => {
    expect(powerLine(t, 2, ws({ shieldStack: 2 }), true)).toEqual({ text: 'Power 6 / 6', low: false });
  });
});
```
and create `stringsPower.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { strings } from './strings.ts';

const KEYS = ['powerRec', 'powerShort', 'hookPower'];

describe('power strings', () => {
  it('every key exists in en and zh-TW', () => {
    for (const loc of ['en', 'zh-TW']) for (const k of KEYS) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
  });
  it('en and zh-TW still define the same keys', () => {
    expect(Object.keys(strings['zh-TW']!).sort()).toEqual(Object.keys(strings.en!).sort());
  });
  it('the texts keep their placeholders so the formatter can fill them', () => {
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      expect(t('powerRec')).toContain('{rec}');
      expect(t('powerRec')).toContain('{have}');
      expect(t('powerShort')).toContain('{rec}');
      for (const p of ['{name}', '{lv}', '{boss}']) expect(t('hookPower'), `${loc} ${p}`).toContain(p);
    }
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/stringsPower.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `powerLine is not a function` and `en powerRec` expected undefined to be truthy
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
Append to `stagePower.ts`:
```ts
export interface PowerLine {
  text: string;
  /** True while the player is below the recommendation (drawn in the warning colour). */
  low: boolean;
}

/** Title and banner text. `t` resolves `powerRec` / `powerShort`. Null for a stage that asks for nothing (stage 1). */
export function powerLine(t: (key: string) => string, stage: StageDef | number, w: Workshop, short = false): PowerLine | null {
  const rec = recommendedPower(stage);
  if (rec <= 0) return null;
  const have = playerPower(w);
  return { text: t(short ? 'powerShort' : 'powerRec').replace('{rec}', String(rec)).replace('{have}', String(have)), low: have < rec };
}
```
In `strings.ts`, group `// power` in `en:`
```ts
    powerRec: 'Recommended power {rec} / yours {have}',
    powerShort: 'Power {have} / {rec}',
    hookPower: 'Upgrade {name} to Lv {lv} to beat {boss}',
```
and in `'zh-TW':`
```ts
    powerRec: '建議戰力 {rec} / 目前 {have}',
    powerShort: '戰力 {have} / {rec}',
    hookPower: '把{name}升到 Lv {lv} 就能打敗{boss}',
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/stringsPower.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Keep the three keys in one `// power` group per language.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/stringsPower.test.ts games/neon-rush-stages/src/strings.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stagePower.ts games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsPower.test.ts && git commit -m "feat(neon-rush-stages): ✨ power line text and strings (en + zh-TW)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 51: Almost-there hook: "Upgrade X to Lv N to beat the boss"
**Goal:** Prove a death inside a boss while underpowered adds an upgrade hook naming the best upgrade and level (ranked among the other hooks, capped at three), and that nothing is added in the ramp, after a clear, on stage 1, or when the player is strong enough.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/almostThere.ts` (existing Task 31)
- Test: `games/neon-rush-stages/src/almostThere.test.ts`
- Modify: `games/neon-rush-stages/src/stringsMeta.test.ts` (existing Task 32; one more hook in the formatting test)

**RED - Write Failing Test**
Append to `almostThere.test.ts` (add `emptyWorkshop` from `./workshop.ts` to the imports; `base`, `s1`, `STAGES`, `bossStartClock` already exist there):
```ts
describe('power hook', () => {
  const s4 = STAGES[3]!;
  const inBoss = { ...base, stage: s4, clock: bossStartClock(s4) + 40 };
  it('a boss death with a power gap names the best upgrade and the level to reach, after the boss hook', () => {
    const hooks = almostThere({ ...inBoss, workshop: emptyWorkshop() });
    expect(hooks.map((h) => h.kind)).toEqual(['boss', 'power']);
    expect(hooks[1]).toEqual({ kind: 'power', stage: 4, id: 'shieldStack', toLevel: 3, frac: 0.5 });
  });
  it('the closer to the recommendation, the earlier the hook is ranked', () => {
    const near = almostThere({ ...inBoss, workshop: { ...emptyWorkshop(), shieldStack: 4, shield: 3 } });
    expect(near.find((h) => h.kind === 'power')).toMatchObject({ frac: 6 / 24 });
  });
  it('no power hook in the ramp, after a clear, on stage 1, or when the workshop already meets the recommendation', () => {
    const w = emptyWorkshop();
    expect(almostThere({ ...base, stage: s4, clock: s4.clockStart + 10, workshop: w })).toEqual([]);
    expect(almostThere({ ...inBoss, outcome: 'clear', clock: 335, workshop: w })).toEqual([]);
    expect(almostThere({ ...base, clock: bossStartClock(s1) + 25, workshop: w }).map((h) => h.kind)).toEqual(['boss']);
    expect(almostThere({ ...inBoss, workshop: { ...w, shieldStack: 5, shield: 5 } }).map((h) => h.kind)).toEqual(['boss']);
  });
  it('without a workshop in the input nothing changes', () => {
    expect(almostThere(inBoss).map((h) => h.kind)).toEqual(['boss']);
  });
  it('still capped at three lines, closest first, with the new kind in the mix', () => {
    const hooks = almostThere({
      ...inBoss, workshop: emptyWorkshop(), goal: { kind: 'workshop', id: 'luck', level: 2, cost: 100 }, balance: 90,
      missions: [{ id: 'nearMiss', tier: 1, progress: 8 }, { id: 'starsTotal', tier: 1, progress: 4 }],
    });
    expect(hooks).toHaveLength(3);
    const fr = hooks.map((h) => h.frac);
    expect([...fr].sort((a, b) => a - b)).toEqual(fr);
  });
});
describe('hookLine power', () => {
  const t = (k: string): string => ({ hookPower: 'Upgrade {name} to Lv {lv} to beat {boss}' } as Record<string, string>)[k] ?? k;
  it('names the upgrade, the level and the boss', () => {
    expect(hookLine(t, { kind: 'power', stage: 4, id: 'shieldStack', toLevel: 3, frac: 0.5 }, 'Shield Stack', 'Sleet Serpent'))
      .toBe('Upgrade Shield Stack to Lv 3 to beat Sleet Serpent');
  });
});
```
In `stringsMeta.test.ts` add to the `hooks` array of "hook lines format cleanly": `[{ kind: 'power', stage: 4, id: 'shieldStack', toLevel: 3, frac: 0.5 }, 'Shield Stack'],` and call `hookLine(t, h, name, 'Sleet Serpent')` in the loop (the fourth argument is optional for the other kinds).
Numbers: stage 4 recommends 24; an empty workshop has a gap of 24 so `frac = min(0.5, 24 / 24) = 0.5`; Shield Stack 4 + Shield 3 = 12 + 6 = 18, gap 6, `frac = 6 / 24`.

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts games/neon-rush-stages/src/stringsMeta.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: the hook list is `["boss"]` (no `power` entry) and `hookLine` renders `Upgrade ... undefined` / NaN for the new kind
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `almostThere.ts`:
```ts
import { powerGap, recommendedPower, upgradeAdvice } from './stagePower.ts';
import type { UpgradeId, Workshop } from './workshop.ts';

// Hook union: one more member
  | { kind: 'power'; stage: number; id: UpgradeId; toLevel: number; frac: number };

// HookInput: one more optional field
  /** Workshop levels; when given, a boss death while underpowered adds the upgrade hook. */
  workshop?: Workshop;

// ORDER keeps the relative order and gains the new kind between boss and mission
const ORDER: Record<Hook['kind'], number> = { unlock: 0, boss: 1, power: 2, mission: 3, workshop: 4, skin: 5 };
```
In `almostThere()` after the `if (i.outcome === 'fail') { ... }` boss block add:
```ts
  if (i.outcome === 'fail' && i.workshop) {
    const p = phaseAt(i.stage, Number.isFinite(i.clock) ? i.clock : 0);
    const advice = p.kind === 'boss' ? upgradeAdvice(i.workshop, i.stage) : null;
    if (advice) {
      const frac = Math.min(CLOSE_FRAC, powerGap(i.stage, i.workshop) / recommendedPower(i.stage));
      out.push({ kind: 'power', stage: i.stage.n, id: advice.id, toLevel: advice.toLevel, frac });
    }
  }
```
and extend `hookLine` with an optional fourth argument and the new case:
```ts
export function hookLine(t: (key: string) => string, h: Hook, name: string, extra = ''): string {
  switch (h.kind) {
    case 'unlock': return fill(t('hookUnlock'), { n: h.stage });
    case 'boss': return fill(t('hookBoss'), { n: h.remainingSec, boss: name });
    case 'power': return fill(t('hookPower'), { name, lv: h.toLevel, boss: extra });
    case 'mission': return fill(t('hookMission'), { label: name, n: h.remaining });
    default: return h.need <= 0 ? fill(t('hookReady'), { name }) : fill(t('hookCoins'), { n: h.need, name });
  }
}
```
Why `CLOSE_FRAC` as the cap: a boss-death upgrade hint is always worth showing when underpowered, but a half-missing recommendation ranks behind a boss that was 5 s from falling.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts games/neon-rush-stages/src/stringsMeta.test.ts games/neon-rush-stages/src/stagePower.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` reports 0 errors (the `switch` over `Hook["kind"]` is exhaustive).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; `hookLine` keeps its three-argument form working for every other kind.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts games/neon-rush-stages/src/stringsMeta.test.ts games/neon-rush-stages/src/settle.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/almostThere.ts games/neon-rush-stages/src/almostThere.test.ts games/neon-rush-stages/src/stringsMeta.test.ts && git commit -m "feat(neon-rush-stages): ✨ almost-there hook that names the upgrade to beat the boss" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 52: Title shows the recommended power of the selected stage (E2E-driven)
**Goal:** Prove the title shows "Recommended power N / yours M" for the selected stage, nothing for stage 1, and that it follows the chip the player selects.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/titleExtras.ts` (written by existing Task 33; chips by Task 41)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts` (helpers `chips`, `clickGame`, `openTitle`, `seed`, `watch` and the `STAGES` import exist from Tasks 33 and 41):
```ts
test('title shows the recommended power of the selected stage, and nothing for stage 1', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, {
    stages: JSON.stringify({ v: 1, unlocked: 4, selected: 4, medals: { 1: 3, 2: 3, 3: 3 }, fails: {} }),
    workshop: JSON.stringify({ shield: 2 }), // power 4
  });
  await openTitle(page);
  await page.waitForFunction((n) => (window as unknown as { __ddTitle?: { chips?: unknown[] } }).__ddTitle?.chips?.length === n, STAGES.length);
  const line = () => page.evaluate(() => (window as unknown as { __ddTitle: { powerLine?: string } }).__ddTitle.powerLine ?? null);
  expect(await line()).toBe('Recommended power 24 / yours 4');
  const t = await chips(page);
  await clickGame(page, t.chips[0]!.x, t.chips[0]!.y); // stage 1 asks for nothing
  await expect.poll(line).toBe('');
  await clickGame(page, t.chips[1]!.x, t.chips[1]!.y); // stage 2 recommends 6
  await expect.poll(line).toBe('Recommended power 6 / yours 4');
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "recommended power"`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expect(received).toBe("Recommended power 24 / yours 4")` received `null` (the title hook has no `powerLine`)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `titleExtras.ts`:
- imports: `import { chipsBottom } from './chipLayout.ts';` (merge), `import { powerLine } from './stagePower.ts';`, and `emptyWorkshop, type Workshop` from `./workshop.ts` (merge with the existing `sanitizeWorkshop` import).
- state next to `stages`: `let workshop: Workshop = emptyWorkshop();`
- `load()`: return `workshop: sanitizeWorkshop(rawWs),` (the `rawWs` read already exists) and in the `void load(kit).then((s) => { ... })` assign `workshop = s.workshop;`.
- in `render()`, after the chip loop (the `anchors` local from Task 41):
```ts
    const pl = powerLine((k) => kit.t(k), stages.selected, workshop);
    if (pl) txt(land ? leftCx : ctx.width / 2, chipsBottom(STAGES.length, anchors) + 14, pl.text, 20, pl.low ? 0xffb347 : 0x7dff5a);
```
- in the `__ddTitle` hook block add `powerLine: powerLine((k) => kit.t(k), stages.selected, workshop)?.text ?? '',`.
Layout rule: the line sits 14 px under the last chip row or pip (`chipsBottom`), so it moves with the layout and never overlaps a chip.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Screenshots (scratchpad) of the title at 720x1280, 1920x1080 and 800x450 with stage 4 selected: the line is readable (at least 14 CSS px at 800x450), orange while underpowered, and overlaps nothing; the owner reviews them.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; keep the colours as two named constants at the top of the file if the editor flags the magic numbers.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/titleExtras.ts && git commit -m "feat(neon-rush-stages): ✨ title shows recommended power for the selected stage" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 53: Stage banner shows "Power N / M" (E2E-driven)
**Goal:** Prove the 2 s stage banner at the start of a run carries the short power line from stage 2 on, and not on stage 1.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (the banner text set by existing Task 21)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
test('the stage banner shows the power line from stage 2 on', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, {
    stages: JSON.stringify({ v: 1, unlocked: 4, selected: 4, medals: { 1: 3, 2: 3, 3: 3 }, fails: {} }),
    workshop: JSON.stringify({ shield: 2 }),
  });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 4);
  expect((await stats(page)).graceText ?? '').toContain('Power 4 / 24');
  expect(errors).toEqual([]);
});

test('stage 1 banner has no power line', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, {});
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  const text = (await stats(page)).graceText ?? 'missing';
  expect(text).not.toBe('missing');
  expect(text).not.toContain('Power');
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "banner"`

Confirm:
- Test fails (not errors)
- Failure message is expected: both tests fail on `graceText` (`expect("").toContain("Power 4 / 24")`, and `missing`): the stats hook has no `graceText` yet
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `PlayScene.ts`:
- `import { powerLine } from './stagePower.ts';`
- where Task 21 sets the banner text (`this.graceBanner.setText(this.kit.t('stageBanner')...)`), build the second and third lines:
```ts
      const pl = powerLine((k) => this.kit.t(k), this.stage, ws, true);
      this.graceBanner.setText(
        this.kit.t('stageBanner').replace('{n}', String(this.stage.n)) + '\n' + this.kit.t('stage.' + this.stage.n + '.name') + (pl ? '\n' + pl.text : ''),
      );
```
(`ws` is the sanitized workshop already loaded in that block for `buildRunConfig`; if the variable has another name, use that one.)
- in the `__dd.stats()` hook add `graceText: this.graceBanner.text,`.
The banner is 2 s long and never overlaps a boss banner (Task 11 windows), so the third line only adds height; check it does not run off the 720 px field at 84 px: if the stage-name line is the widest, set the banner font to 64 px for the third line only (`setFontSize` is per object, so use a second `Text` object `this.powerBanner` centred 56 px below `graceBanner` and shown by the same visibility rule as `graceBanner`, with the same text in `graceText` joined by `\n`).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Screenshots (scratchpad) of the stage 4 banner in portrait 720x1280 and landscape 1920x1080: three lines fit, no overlap with the HUD bar; the owner reviews them.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages/src/hudLayout.test.ts && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ stage banner shows recommended power" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 54: Results show the upgrade hook after an under-powered boss death (E2E-driven)
**Goal:** Prove that dying inside the stage 4 boss with an empty workshop puts a power hook on the results (Shield Stack to Lv 3) and that its line names the upgrade and the boss in the player language.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/results.ts` (written by existing Task 34)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
test('results after an under-powered boss death name the upgrade to buy', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 4, selected: 4, medals: { 1: 3, 2: 3, 3: 3 }, fails: {} }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 4);
  await page.evaluate(() => { (window as unknown as NW).__dd!.god = true; });
  await warp(page, 61); // ramp is 60 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'boss');
  await warp(page, 35); // boss phase 3 starts at 30 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 2);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  const r = await results(page);
  expect(r.outcome).toBe('fail');
  expect(r.hooks.find((h: { kind: string }) => h.kind === 'power')).toMatchObject({ kind: 'power', stage: 4, id: 'shieldStack', toLevel: 3 });
  expect(r.hookLines.some((l: string) => l.includes('Upgrade Shield Stack to Lv 3 to beat Sleet Serpent'))).toBe(true);
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g "under-powered"`

Confirm:
- Test fails (not errors)
- Failure message is expected: `r.hooks.find(...)` is undefined (no `power` hook: `almostThere` gets no workshop) and `r.hookLines` is undefined
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `results.ts` (Task 34 block that calls `almostThere`):
```ts
    const hooks = almostThere({
      stage, outcome: run.outcome, clock: run.clock, unlockedNext: settled.stages.unlockedNext,
      goal: settled.goal, balance: settled.coinsAfter, missions: settled.missions.state.active,
      workshop: saved.workshop, // the same `Saved` object that was passed to settleRun (use its real variable name)
    });
```
- Hook names: add `power` to the name switch: name `kit.t('upgrade.' + h.id)`, extra `kit.t('boss.' + stage.boss.id)`; the drawn line is `hookLine(kit.t, h, name, bossName)` for every kind (pass `bossName` always; it is ignored by the others).
- Test hook: add `hookLines: <the array of the drawn hook strings>,` next to `hooks` in the `__dd.results` object.
- The workshop is read-only here (no purchase happens on this screen).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Screenshots (scratchpad) of the results with the boss hook and the power hook (portrait and landscape): three hook lines at most, no overlap with the coin bar or the main button; the owner reviews them.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/results.ts && git commit -m "feat(neon-rush-stages): ✨ results name the upgrade to buy after an under-powered boss death" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 55: Economy simulation: a scripted average player clears all five stages in 10-20 minutes
**Goal:** Prove, with a pure deterministic model of a scripted player (clear chance from skill and power, coins from tries and clears, greedy upgrade buying), that the economy and the recommended powers land the full five-stage clear in 10-20 minutes for an average player, that upgrades are the gate (without buying, an average player needs far longer), and that a skilled player can still do every stage at power 0.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/economySim.ts`
- Test: `games/neon-rush-stages/src/economySim.test.ts`

**RED - Write Failing Test**
Context: reuses `STAGES`/`stageLength` (Tasks 8, 45), `MEDAL_STEP_COINS` (Task 12), `playerPower`/`recommendedPower`/`POWER_WEIGHT` (Task 48), and `nextCost`/`maxLevel`/`emptyWorkshop`/`UPGRADE_IDS` from `workshop.ts`. The model is data, not an oracle: the real game is calibrated by the owner playtest (Task 67), which can edit the constants and re-run this test.
```ts
// games/neon-rush-stages/src/economySim.test.ts
import { describe, expect, it } from 'vitest';
import { HARDNESS, SIM, SKILL, clearChance, simulate } from './economySim.ts';
import { STAGES } from './stages.ts';

describe('clearChance', () => {
  it('rises with skill and with power, and is clamped to [5 %, 95 %]', () => {
    const s3 = STAGES[2]!;
    expect(clearChance(0.9, s3, 14)).toBeGreaterThan(clearChance(0.7, s3, 14));
    expect(clearChance(0.8, s3, 20)).toBeGreaterThan(clearChance(0.8, s3, 10));
    expect(clearChance(0, s3, 0)).toBe(SIM.minChance);
    expect(clearChance(2, s3, 99)).toBe(SIM.maxChance);
  });
  it('every stage is harder than the one before it', () => {
    const h = STAGES.map((s) => HARDNESS[s.n]!);
    expect(h).toEqual([...h].sort((a, b) => a - b));
  });
  it('upgrades are the gate: an average player at power 0 has at most 10 % on stage 5, a skilled one at least 10 % on every stage', () => {
    expect(clearChance(SKILL.average, STAGES[4]!, 0)).toBeLessThanOrEqual(0.1);
    for (const s of STAGES) expect(clearChance(SKILL.skilled, s, 0), `stage ${s.n}`).toBeGreaterThanOrEqual(0.1);
  });
});

describe('simulate', () => {
  it('an average player clears all five stages in 10-20 minutes', () => {
    const r = simulate(SKILL.average);
    expect(r.finished).toBe(true);
    expect(r.minutes).toBeGreaterThanOrEqual(10);
    expect(r.minutes).toBeLessThanOrEqual(20);
    expect(r.perStage).toHaveLength(5);
  });
  it('a weak player takes longer but is not stuck, and a skilled player is not faster than 8 minutes', () => {
    const weak = simulate(SKILL.weak);
    expect(weak.finished).toBe(true);
    expect(weak.minutes).toBeLessThanOrEqual(25);
    expect(simulate(SKILL.skilled).minutes).toBeGreaterThanOrEqual(8);
  });
  it('late stages take the retries: stage 4 and 5 need more tries than stage 1 for the average player', () => {
    const r = simulate(SKILL.average);
    const tries = r.perStage.map((p) => p.tries);
    expect(tries[3]! + tries[4]!).toBeGreaterThan(2 * tries[0]!);
    expect(tries[4]!).toBeGreaterThanOrEqual(3);
  });
  it('upgrades are bought on a steady rhythm: at least one purchase per two tries', () => {
    const r = simulate(SKILL.average);
    expect(r.purchases / r.tries).toBeGreaterThanOrEqual(0.5);
  });
  it('without buying a single upgrade the average player needs more than 30 minutes, a skilled player still finishes in under 30', () => {
    expect(simulate(SKILL.average, { buy: false }).minutes).toBeGreaterThan(30);
    const skilled = simulate(SKILL.skilled, { buy: false });
    expect(skilled.finished).toBe(true);
    expect(skilled.minutes).toBeLessThanOrEqual(30);
  });
  it('a 30 % poorer economy still finishes in 20 minutes for the average player', () => {
    expect(simulate(SKILL.average, { income: 0.7 }).minutes).toBeLessThanOrEqual(20);
  });
  it('is deterministic', () => {
    expect(simulate(SKILL.average)).toEqual(simulate(SKILL.average));
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/economySim.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./economySim.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
// games/neon-rush-stages/src/economySim.ts
import { MEDAL_STEP_COINS } from './stageSave.ts';
import { POWER_WEIGHT, playerPower, recommendedPower } from './stagePower.ts';
import { STAGES, stageLength, type StageDef } from './stages.ts';
import { UPGRADE_IDS, emptyWorkshop, maxLevel, nextCost } from './workshop.ts';

/** Scripted-player constants. All tunable data; the test pins the outcome, not the constants. */
export const SIM = {
  /** Clear-chance change per power point above (below) the stage recommendation. */
  gain: 0.015,
  minChance: 0.05,
  maxChance: 0.95,
  /** A failed try lasts this share of the stage (deaths cluster mid-boss, so about half). */
  failShare: 0.5,
  /** Seconds between tries: results screen, one tap. */
  overheadSec: 8,
  /** Stars collected per second survived (a star every ~6-9 s, most of them caught). */
  starsPerSec: 0.08,
  /** Rank coin multiplier at a mid-campaign rank (rankMultiplier(3) = 1.10). */
  rank: 1.1,
  /** Mission coins per try on average (20 x tier, about one completion per 4-5 tries). */
  missionCoins: 6,
} as const;

/** Stage difficulty for a player of skill s: chance = s - HARDNESS + gain * (power - recommended). */
export const HARDNESS: Readonly<Record<number, number>> = { 1: 0.1, 2: 0.18, 3: 0.26, 4: 0.3, 5: 0.34 };
export const SKILL = { weak: 0.6, average: 0.8, skilled: 1.0 } as const;

export function clearChance(skill: number, stage: StageDef, power: number): number {
  const raw = skill - (HARDNESS[stage.n] ?? 0.5) + SIM.gain * (power - recommendedPower(stage));
  return Math.min(SIM.maxChance, Math.max(SIM.minChance, raw));
}

export interface SimOptions {
  /** Buy upgrades greedily after every try (default true). */
  buy?: boolean;
  /** Income scale (stars, missions, rank bonus, clear coins); 0.7 = a 30 % poorer economy. */
  income?: number;
  maxTries?: number;
}
export interface SimResult {
  finished: boolean;
  minutes: number;
  tries: number;
  purchases: number;
  perStage: Array<{ stage: number; tries: number; minutes: number; power: number }>;
}

/**
 * Deterministic expected-value run: each try adds its clear chance to a credit, and the stage is cleared when the credit
 * reaches 1 (so a 40 % stage takes 3 tries, a 70 % stage 2). Coins and the greedy upgrade shopping follow the real formulas.
 */
export function simulate(skill: number, opts: SimOptions = {}): SimResult {
  const buy = opts.buy ?? true;
  const k = opts.income ?? 1;
  const rank = 1 + (SIM.rank - 1) * k;
  const levels = emptyWorkshop();
  const perStage: SimResult['perStage'] = [];
  let coins = 0;
  let seconds = 0;
  let tries = 0;
  let purchases = 0;
  let credit = 0;
  let i = 0;
  let stageTries = 0;
  let stageStartSec = 0;
  while (i < STAGES.length && tries < (opts.maxTries ?? 400)) {
    const stage = STAGES[i]!;
    tries++;
    stageTries++;
    credit += clearChance(skill, stage, playerPower(levels));
    const cleared = credit >= 1;
    const sec = stageLength(stage) * (cleared ? 1 : SIM.failShare);
    seconds += sec + SIM.overheadSec;
    coins += Math.round((sec * SIM.starsPerSec * k + Math.floor(sec / 5)) * rank) + SIM.missionCoins * k;
    if (cleared) {
      credit = 0;
      coins += Math.round(stage.firstClearCoins * k) + MEDAL_STEP_COINS; // an average medal: one step above bronze
      perStage.push({ stage: stage.n, tries: stageTries, minutes: (seconds - stageStartSec) / 60, power: playerPower(levels) });
      stageTries = 0;
      stageStartSec = seconds;
      i++;
    }
    while (buy) {
      let best: { id: (typeof UPGRADE_IDS)[number]; cost: number; eff: number } | null = null;
      for (const id of UPGRADE_IDS) {
        const cost = nextCost(levels[id], maxLevel(id));
        if (cost === null || cost > coins) continue;
        const eff = POWER_WEIGHT[id] / cost;
        if (best === null || eff > best.eff) best = { id, cost, eff };
      }
      if (best === null) break;
      coins -= best.cost;
      levels[best.id]++;
      purchases++;
    }
  }
  return { finished: i >= STAGES.length, minutes: seconds / 60, tries, purchases, perStage };
}
```
Why these numbers (tunable, one line each): `HARDNESS` 0.10 to 0.34 and `gain` 0.015 make a stage at its recommended power a 70 % / 62 % / 54 % / 50 % / 46 % chance for the average player (skill 0.8), and at power 0 only 14 % (stage 4) / 5 % (stage 5), while a skilled player (1.0) keeps 34 % / 15 %: upgrades are the gate, skill is still enough; `failShare` 0.5 and `overheadSec` 8 give about 65 s per failed late try, so the model reproduces the approved target of 3-4 tries on stage 4 and 5-6 on stage 5; income constants follow the real formulas (`coinsForRun`: 1 per star and 1 per 5 s, rank 1.1, missions about 6 per try, clear coins from Task 45).
Calibration run while writing this plan (a scratch Node script that mirrors this code): average 13.8 min / 10 tries / 23 purchases, weak 16.9 min, skilled 13.8 min, income x0.7 average 14.9 min, no purchases average 41.3 min and skilled 20.3 min. If the first GREEN run differs, the tuning ladder is: `HARDNESS` (stage difficulty), `gain` (how much upgrades matter), `RECOMMENDED_POWER` (Task 48), clear coins (Task 45); never loosen the assertions.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/economySim.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- The printed `simulate(SKILL.average)` minutes are noted in the Progress log (expected about 13.8).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; if `levels[best.id]++` trips the readonly type, copy the workshop with a spread instead of changing `emptyWorkshop`.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/economySim.test.ts games/neon-rush-stages/src/stagePower.test.ts games/neon-rush-stages/src/workshop.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/economySim.ts games/neon-rush-stages/src/economySim.test.ts && git commit -m "test(neon-rush-stages): ✅ economy simulation keeps the full clear at 10-20 minutes" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 56: Independent verification of the upgrade-gated progression
**Goal:** A fresh agent (never the author) proves Phases P1-P2 are green at nightly strength and that the upgrade hooks appear in the real game.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none modified (report only; any fix goes back to the author as a new task).

**Procedure:**
Dispatched by the commander to a fresh sonnet agent; the agent must not dispatch further.
1. `npm run typecheck`
2. `PROPERTY_SEEDS=300 npm test` (includes the five-stage fairness suite and `economySim.test.ts`)
3. `npm run test:smoke`, `npm run test:rwd`, `npm run test:site`
4. `npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts` (title power line, banner power line, results power hook, stage 5)
5. `git diff --stat bc3a3a6 -- games/dodge-drop` is empty.
6. Report pass/fail counts and the actual output tails. A command blocked by a permission gate means STOP and report BLOCKED; never substitute reading files for running it.

**Confirm:**
- Every command exits 0; zero skipped property seeds; dodge-drop untouched.
- The commander appends the numbers (including the `economySim` average minutes) to the Progress log.


### Phase P3: Store presence and visual polish - closes G3, G4, G5

Goal of the phase: the game looks bright and cared for in the store and on screen. The art, cover, video and copy tasks are PROPOSED EXCEPTIONS (their output is judged by the owner's eye, not by an assertion); the one pure piece (which expression a boss shows) is a normal TDD task. Everything here is behaviour-neutral: the existing unit and e2e suites must stay green.

#### Task 57: Boss mood: idle, attack, hurt and defeated faces (pure state)
**Goal:** Prove which expression a boss shows (idle, attack, hurt, defeated) from the three facts the scene knows, with the priority defeated over hurt over attack over idle, and what each face looks like as data.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/bossMood.ts`
- Test: `games/neon-rush-stages/src/bossMood.test.ts`

**RED - Write Failing Test**
```ts
// games/neon-rush-stages/src/bossMood.test.ts
import { describe, expect, it } from 'vitest';
import { HURT_SECONDS, faceFor, moodFor } from './bossMood.ts';

const calm = { mouthOpen: false, sinceFlash: 99, defeated: false };

describe('moodFor', () => {
  it('idle by default, attack while a wave is about to spawn', () => {
    expect(moodFor(calm)).toBe('idle');
    expect(moodFor({ ...calm, mouthOpen: true })).toBe('attack');
  });
  it('a phase flash makes the boss hurt for HURT_SECONDS, then it recovers', () => {
    expect(HURT_SECONDS).toBe(0.35);
    expect(moodFor({ ...calm, sinceFlash: 0 })).toBe('hurt');
    expect(moodFor({ ...calm, sinceFlash: 0.34 })).toBe('hurt');
    expect(moodFor({ ...calm, sinceFlash: 0.35 })).toBe('idle');
  });
  it('hurt beats attack, defeated beats everything', () => {
    expect(moodFor({ mouthOpen: true, sinceFlash: 0.1, defeated: false })).toBe('hurt');
    expect(moodFor({ mouthOpen: true, sinceFlash: 0.1, defeated: true })).toBe('defeated');
  });
  it('is safe on NaN and negative times (not hurt)', () => {
    expect(moodFor({ ...calm, sinceFlash: Number.NaN })).toBe('idle');
    expect(moodFor({ ...calm, sinceFlash: -1 })).toBe('idle');
  });
});

describe('faceFor', () => {
  it('idle: open eyes and a flat mouth; attack: open mouth', () => {
    expect(faceFor('idle')).toEqual({ eyeOpen: 1, mouth: 'line', sweat: false, crossEyes: false });
    expect(faceFor('attack').mouth).toBe('open');
  });
  it('hurt: squinting eyes, wobbly mouth, a sweat drop', () => {
    expect(faceFor('hurt')).toEqual({ eyeOpen: 0.35, mouth: 'wobble', sweat: true, crossEyes: false });
  });
  it('defeated: crossed eyes and a tongue', () => {
    expect(faceFor('defeated')).toMatchObject({ crossEyes: true, mouth: 'tongue' });
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/bossMood.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./bossMood.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
// games/neon-rush-stages/src/bossMood.ts
export type BossMood = 'idle' | 'attack' | 'hurt' | 'defeated';
export type BossMouth = 'line' | 'open' | 'wobble' | 'tongue';

/** How long a boss looks hurt after a phase change flash. Tunable: long enough to read, short enough not to hide the next wave. */
export const HURT_SECONDS = 0.35;

export interface MoodInput {
  /** A wave spawns within 0.35 s (the existing mouth-open telegraph). */
  mouthOpen: boolean;
  /** Seconds since the last phase flash. */
  sinceFlash: number;
  defeated: boolean;
}

export function moodFor(i: MoodInput): BossMood {
  if (i.defeated) return 'defeated';
  if (i.sinceFlash >= 0 && i.sinceFlash < HURT_SECONDS) return 'hurt';
  return i.mouthOpen ? 'attack' : 'idle';
}

export interface Face {
  /** 1 = wide open, 0 = closed. */
  eyeOpen: number;
  mouth: BossMouth;
  sweat: boolean;
  crossEyes: boolean;
}

const FACES: Record<BossMood, Face> = {
  idle: { eyeOpen: 1, mouth: 'line', sweat: false, crossEyes: false },
  attack: { eyeOpen: 1, mouth: 'open', sweat: false, crossEyes: false },
  hurt: { eyeOpen: 0.35, mouth: 'wobble', sweat: true, crossEyes: false },
  defeated: { eyeOpen: 1, mouth: 'tongue', sweat: false, crossEyes: true },
};

export const faceFor = (m: BossMood): Face => FACES[m];
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/bossMood.test.ts && npm run typecheck`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/bossMood.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/bossMood.ts games/neon-rush-stages/src/bossMood.test.ts && git commit -m "feat(neon-rush-stages): ✨ boss mood states for idle, attack, hurt and defeated faces" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 58: Boss art: signature feature for the two late bosses and expressions for all five
**Exception Type:** Rendering-only (procedural Phaser Graphics; not one of the three pre-approved types)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: what "cute and polished" looks like cannot be asserted by a unit test; the tested part (which face to show) is Task 57, and the art is judged by owner screenshot review.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/bossArt.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (call sites of `BossView.update`, `flash`, `defeat`)

**Implementation**
Data and drawing only; behaviour (spawns, fairness) is untouched.
1. `BossLook` gets two fields; the five rows get values (existing bosses `segments: 0, halo: false`):
```ts
  /** Extra round puffs trailing both sides of the body (a segmented serpent). */
  segments: number;
  /** A rotating eclipse ring behind the body. */
  halo: boolean;
```
   `sleetSerpent`: `segments: 3, halo: false`; `eclipseColossus`: `segments: 0, halo: true`.
2. `ensureBossTexture`: when `look.segments > 0` widen the canvas by 160 px (`const W = look.w + pad * 2 + (look.segments > 0 ? 160 : 0);`, `cx` stays the middle) and after the lobes draw, alternating right/left of the body, `segments` puffs of decreasing size: for `k = 1..segments` at `cx + side * (look.w * 0.5 + 20 + Math.floor((k - 1) / 2) * 50)`, `cy + (k % 2 === 0 ? 14 : -10)`, size `96 - 16 * k` px, same `look.shade` fill and white outline. Sleet Serpent also gets an icy tint on its body colour (`0xbfe9ff`, already set) and two small ice-spike triangles on top (`look.shade`).
3. `BossView`: new private fields `private flashAt = -99; private isDefeated = false; private halo: Phaser.GameObjects.Graphics | null = null;`. In the constructor `if (look.halo) this.halo = scene.add.graphics().setDepth(2);`. `flash()` becomes `this.flashAt = this.t;` (the old `flashUntil` alpha dip stays as a quick white tint). `update(dt, lookX, mouthOpen, phase)` replaces the face block:
```ts
    const mood = moodFor({ mouthOpen, sinceFlash: this.t - this.flashAt, defeated: this.isDefeated });
    const face = faceFor(mood);
    // eyes
    for (const s of [-1, 1]) {
      const px = this.x + s * this.look.w * 0.17;
      const py = y - this.look.h * 0.05;
      g.fillStyle(this.look.eye, 1).fillEllipse(px, py, 46, 52 * blink * face.eyeOpen);
      if (face.crossEyes) {
        g.lineStyle(6, 0x1a1033, 1).lineBetween(px - 10, py - 10, px + 10, py + 10).lineBetween(px - 10, py + 10, px + 10, py - 10);
      } else {
        g.fillStyle(0x1a1033, 1).fillCircle(px + ex, py + 4, 11 * blink * face.eyeOpen + 1);
      }
      if (face.sweat && s === 1) g.fillStyle(0x7fe7ff, 1).fillEllipse(px + 26, py + 14, 10, 16);
    }
    // mouth
    const my = y + this.look.h * 0.2;
    g.fillStyle(0x1a1033, 1);
    if (face.mouth === 'open') g.fillEllipse(this.x, my + 8, 58, 40);
    else if (face.mouth === 'wobble') g.fillEllipse(this.x + Math.sin(this.t * 40) * 4, my + 2, 40, 14);
    else if (face.mouth === 'tongue') { g.fillEllipse(this.x, my + 6, 52, 30); g.fillStyle(0xff7a93, 1).fillEllipse(this.x + 8, my + 18, 22, 16); }
    else g.fillEllipse(this.x, my, 44, 8);
    // eclipse halo: a dark disc with a bright rim and eight slowly turning rays
    if (this.halo) {
      const hy = y - this.look.h * 0.1;
      const r = this.look.h * 0.62;
      const h = this.halo.clear();
      h.lineStyle(8, 0xffb347, 0.9).strokeCircle(this.x, hy, r);
      for (let i = 0; i < 8; i++) {
        const a = this.t * 0.6 + (i * Math.PI) / 4;
        h.lineStyle(6, 0xffd166, 0.8).lineBetween(this.x + Math.cos(a) * r, hy + Math.sin(a) * r, this.x + Math.cos(a) * (r + 34), hy + Math.sin(a) * (r + 34));
      }
    }
```
   (`import { faceFor, moodFor } from './bossMood.ts';`; `phase` stays for the Task 28 lightning.) `defeat()` first line: `this.isDefeated = true;` and also fades `this.halo`; `destroy()` destroys `this.halo`.
4. `PlayScene.ts`: the existing `boss.flash()` on phase change and `boss.defeat(...)` need no change; confirm `boss.update` is still called with `(dt, this.player.x, open, phase)`.
Boss silhouettes to review: Stormling round grey-blue, Gloom Whale purple with fin and sway, Thunder Titan tall with crown, Sleet Serpent wide icy body with trailing puffs and sway 30, Eclipse Colossus tall violet body with a turning halo and a crown.

**Verification**
Run: `npx vitest run games/neon-rush-stages && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots (scratchpad) of all five bosses in portrait 720x1280 and landscape 1920x1080 at entry, in an attack telegraph, just after a phase change (hurt) and at the win (defeated): five clearly different silhouettes, original art, chunky outline like the planes, never covering the HUD and never below y = 260.
- The owner reviews and approves the screenshots.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): 🎨 late boss silhouettes and boss expressions" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 59: Brighter stage palettes
**Exception Type:** Rendering-only (colour data tuned by screenshots; not one of the three pre-approved types)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: brightness and mood are judged by eye; the existing look tests only guard the limits (distinct tints, overlay alpha at most 0.4).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/stageLook.ts` (the `STAGE_LOOK` table)

**Implementation**
New-category covers and screenshots are bright and saturated, so the overlays move from "dark mood" to "lit mood". Only the `tint` and `tintAlpha` values change; `night` (no overlay) and every `lightning` flag stay.
```ts
export const STAGE_LOOK: Record<StageLook, LookSpec> = {
  night: { tint: 0x000000, tintAlpha: 0, lightning: false },
  dusk: { tint: 0xff9a5c, tintAlpha: 0.12, lightning: false },
  storm: { tint: 0x2a5bd7, tintAlpha: 0.22, lightning: true },
  frost: { tint: 0xa8ecff, tintAlpha: 0.14, lightning: false },
  eclipse: { tint: 0x7a2a8f, tintAlpha: 0.26, lightning: true },
};
```
Why these values (tunable, adjust after the owner reviews screenshots): dusk shifts to a warmer orange at a lower alpha, storm from near-black navy to a saturated royal blue (still the darkest of the first three), frost is a pale ice cyan, eclipse a violet that stays the darkest look (alpha 0.26 is below the 0.4 cap).
If the owner wants a brighter backdrop than a tint can give (the sky gradient itself), read `src/backdrop.ts` and `src/skyArt.ts` first and add an optional `skyLift` number to `LookSpec` applied to the gradient stops, with its own look test; that is a separate task, not part of this one.

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/stages.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots (scratchpad) of stages 1-5 in portrait and landscape at ramp 30 s: clouds, chevrons and the HUD stay readable on every look; stage 2-5 are visibly different from each other and brighter than the Task 27 values; lightning flashes on stages 3 and 5 stay below depth 100.
- The owner reviews and approves the screenshots.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stageLook.ts && git commit -m "feat(neon-rush-stages): 🎨 brighter stage palettes" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 60: Clear-burst particles and coins that fly to the counter
**Exception Type:** Rendering-only (particles and tweens; not one of the three pre-approved types)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: juice cannot be asserted by value; behaviour stays covered by the existing e2e (win, results, coins unchanged).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (`winStage`, written by existing Task 23)
- Modify: `games/neon-rush-stages/src/results.ts` (coin fly, written by existing Task 34)

**Implementation**
Behaviour-neutral: no value, save or timing changes.
1. `winStage()`: after the existing two bursts from Task 23 add a ring of stars and a short screen-wide confetti:
```ts
    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(i * 140, () => this.fx.burst(W / 2, 300, { color: [0xffe14d, 0xff7ad9, 0x3ff0ff][i]!, count: 36, speed: 460 + i * 80, lifespanMs: 900 }));
    }
```
   (`this.fx.burst` is the existing helper with the options used in Task 23; if it does not accept an array of colours, one call per colour as written.)
2. Results: when `stageCoins > 0`, after the stage coin line is drawn, spawn up to 8 star icons at the coin line position (use the star texture the coin bar already uses; read `results.ts` for its key) and tween each to the coin bar icon position over 600 ms, 60 ms apart (`ease: 'Cubic.In'`, scale 1 to 0.6, destroy on complete). The coin bar number keeps its existing count-up; the flying icons are decoration only and are skipped when `kit.reducedMotion` is true if the kit exposes it (otherwise always on).
3. Keep every effect under the 400 ms input lock of the results overlay in mind: nothing here may delay the Play again button.

**Verification**
Run: `npx vitest run games/neon-rush-stages && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts`

Confirm:
- A scratchpad GIF or screenshot sequence of a stage 1 clear and a stage 5 clear shows the bursts and the coins flying to the counter; no console errors (the e2e specs assert `errors` is empty).
- The owner reviews and approves it.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/PlayScene.ts games/neon-rush-stages/src/results.ts && git commit -m "feat(neon-rush-stages): 🎨 clear bursts and coins that fly to the counter" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 61: Bright store covers: Stormling and the chubby plane, chunky logo
**Exception Type:** Generated code (cover PNGs rendered by `npm run covers` from SVG sources)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: cover art is judged by the owner and by CTR after launch, not by a test; the repo script only checks sizes.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/store/src/landscape.svg` (create if Task 36 did not)
- Modify: `games/neon-rush-stages/store/src/portrait.svg`
- Modify: `games/neon-rush-stages/store/src/square.svg`
- Modify: `games/neon-rush-stages/public/cover.svg` (lobby card; same file as `square.svg`)
- Regenerate: `games/neon-rush-stages/store/landscape-1920x1080.png`, `portrait-800x1200.png`, `square-800x800.png`

**Implementation**
Brief (from the New-category research, G3): a bright dusk sky (periwinkle to pink to gold), Stormling's angry-cute face and the chubby cyan plane centred and large, a chunky white "NEON RUSH" logo over a gold "STORM BOSSES" line with a thick dark outline, no borders, no store badges, no icons, no extra text. Original art only. The script reads the first `<rect fill>` as the letterbox colour, so the sky gradient rect stays first.
Replace the three source files with these (one composition at three sizes) and copy `square.svg` over `public/cover.svg`:

`games/neon-rush-stages/store/src/landscape.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6b7bff"/>
      <stop offset="0.55" stop-color="#ff7eb6"/>
      <stop offset="1" stop-color="#ffd166"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#sky)"/>
  <circle cx="960" cy="457" r="496" fill="url(#glow)"/>
  <g fill="#ffffff" opacity="0.55">
    <ellipse cx="230" cy="324" rx="172" ry="64"/>
    <ellipse cx="1689" cy="237" rx="192" ry="75"/>
    <ellipse cx="268" cy="648" rx="134" ry="48"/>
    <ellipse cx="1651" cy="626" rx="153" ry="54"/>
  </g>
  <g transform="translate(960 330) scale(1.0)">
    <g fill="#e8eeff" stroke="#ffffff" stroke-width="10">
      <ellipse cx="0" cy="20" rx="260" ry="170"/>
      <ellipse cx="-190" cy="60" rx="120" ry="95"/>
      <ellipse cx="190" cy="60" rx="120" ry="95"/>
      <ellipse cx="-110" cy="-90" rx="110" ry="100"/>
      <ellipse cx="120" cy="-100" rx="120" ry="105"/>
    </g>
    <ellipse cx="0" cy="40" rx="250" ry="150" fill="#e8eeff"/>
    <path d="M-40 -178 l22 -46 l10 30 l26 -52 l-6 62 z" fill="#ffe14d" stroke="#1a1033" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="-88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <ellipse cx="88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <circle cx="-78" cy="10" r="21" fill="#1a1033"/>
    <circle cx="78" cy="10" r="21" fill="#1a1033"/>
    <path d="M-146 -64 L-48 -34 M146 -64 L48 -34" stroke="#1a1033" stroke-width="15" stroke-linecap="round"/>
    <path d="M-72 82 Q0 142 72 82 Z" fill="#1a1033"/>
    <path d="M-30 100 Q0 128 30 100 Q0 112 -30 100 Z" fill="#ff7a93"/>
  </g>
  <g transform="translate(960 585) scale(0.9)">
    <ellipse cx="0" cy="150" rx="26" ry="64" fill="#ffffff" opacity="0.6"/>
    <path d="M-175 44 Q-70 8 -22 34 L-22 88 Q-96 96 -175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M175 44 Q70 8 22 34 L22 88 Q96 96 175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M-34 84 L-82 134 L-12 118 Z M34 84 L82 134 L12 118 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <ellipse cx="0" cy="0" rx="78" ry="112" fill="#3ff0ff" stroke="#1a1033" stroke-width="10"/>
    <ellipse cx="0" cy="-38" rx="36" ry="44" fill="#c8f8ff" stroke="#1a1033" stroke-width="8"/>
    <circle cx="-12" cy="-44" r="7" fill="#1a1033"/>
    <circle cx="12" cy="-44" r="7" fill="#1a1033"/>
    <path d="M-12 -26 Q0 -16 12 -26" stroke="#1a1033" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>
  <g font-family="Impact, 'Arial Black', Haettenschweiler, sans-serif" font-weight="900" text-anchor="middle" stroke-linejoin="round" paint-order="stroke">
    <text x="960" y="905" font-size="165" fill="#ffffff" stroke="#2a1060" stroke-width="23">NEON RUSH</text>
    <text x="960" y="1010" font-size="92" fill="#ffe14d" stroke="#2a1060" stroke-width="14">STORM BOSSES</text>
  </g>
</svg>
```

`games/neon-rush-stages/store/src/portrait.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6b7bff"/>
      <stop offset="0.55" stop-color="#ff7eb6"/>
      <stop offset="1" stop-color="#ffd166"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="1200" fill="url(#sky)"/>
  <circle cx="400" cy="475" r="368" fill="url(#glow)"/>
  <g transform="translate(400 300) scale(0.85)">
    <g fill="#e8eeff" stroke="#ffffff" stroke-width="10">
      <ellipse cx="0" cy="20" rx="260" ry="170"/>
      <ellipse cx="-190" cy="60" rx="120" ry="95"/>
      <ellipse cx="190" cy="60" rx="120" ry="95"/>
      <ellipse cx="-110" cy="-90" rx="110" ry="100"/>
      <ellipse cx="120" cy="-100" rx="120" ry="105"/>
    </g>
    <ellipse cx="0" cy="40" rx="250" ry="150" fill="#e8eeff"/>
    <path d="M-40 -178 l22 -46 l10 30 l26 -52 l-6 62 z" fill="#ffe14d" stroke="#1a1033" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="-88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <ellipse cx="88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <circle cx="-78" cy="10" r="21" fill="#1a1033"/>
    <circle cx="78" cy="10" r="21" fill="#1a1033"/>
    <path d="M-146 -64 L-48 -34 M146 -64 L48 -34" stroke="#1a1033" stroke-width="15" stroke-linecap="round"/>
    <path d="M-72 82 Q0 142 72 82 Z" fill="#1a1033"/>
    <path d="M-30 100 Q0 128 30 100 Q0 112 -30 100 Z" fill="#ff7a93"/>
  </g>
  <g transform="translate(400 650) scale(0.85)">
    <ellipse cx="0" cy="150" rx="26" ry="64" fill="#ffffff" opacity="0.6"/>
    <path d="M-175 44 Q-70 8 -22 34 L-22 88 Q-96 96 -175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M175 44 Q70 8 22 34 L22 88 Q96 96 175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M-34 84 L-82 134 L-12 118 Z M34 84 L82 134 L12 118 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <ellipse cx="0" cy="0" rx="78" ry="112" fill="#3ff0ff" stroke="#1a1033" stroke-width="10"/>
    <ellipse cx="0" cy="-38" rx="36" ry="44" fill="#c8f8ff" stroke="#1a1033" stroke-width="8"/>
    <circle cx="-12" cy="-44" r="7" fill="#1a1033"/>
    <circle cx="12" cy="-44" r="7" fill="#1a1033"/>
    <path d="M-12 -26 Q0 -16 12 -26" stroke="#1a1033" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>
  <g font-family="Impact, 'Arial Black', Haettenschweiler, sans-serif" font-weight="900" text-anchor="middle" stroke-linejoin="round" paint-order="stroke">
    <text x="400" y="945" font-size="150" fill="#ffffff" stroke="#2a1060" stroke-width="21">NEON RUSH</text>
    <text x="400" y="1050" font-size="84" fill="#ffe14d" stroke="#2a1060" stroke-width="13">STORM BOSSES</text>
  </g>
</svg>
```

`games/neon-rush-stages/store/src/square.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6b7bff"/>
      <stop offset="0.55" stop-color="#ff7eb6"/>
      <stop offset="1" stop-color="#ffd166"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#sky)"/>
  <circle cx="400" cy="335" r="368" fill="url(#glow)"/>
  <g transform="translate(400 215) scale(0.62)">
    <g fill="#e8eeff" stroke="#ffffff" stroke-width="10">
      <ellipse cx="0" cy="20" rx="260" ry="170"/>
      <ellipse cx="-190" cy="60" rx="120" ry="95"/>
      <ellipse cx="190" cy="60" rx="120" ry="95"/>
      <ellipse cx="-110" cy="-90" rx="110" ry="100"/>
      <ellipse cx="120" cy="-100" rx="120" ry="105"/>
    </g>
    <ellipse cx="0" cy="40" rx="250" ry="150" fill="#e8eeff"/>
    <path d="M-40 -178 l22 -46 l10 30 l26 -52 l-6 62 z" fill="#ffe14d" stroke="#1a1033" stroke-width="6" stroke-linejoin="round"/>
    <ellipse cx="-88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <ellipse cx="88" cy="0" rx="44" ry="52" fill="#ffffff" stroke="#1a1033" stroke-width="7"/>
    <circle cx="-78" cy="10" r="21" fill="#1a1033"/>
    <circle cx="78" cy="10" r="21" fill="#1a1033"/>
    <path d="M-146 -64 L-48 -34 M146 -64 L48 -34" stroke="#1a1033" stroke-width="15" stroke-linecap="round"/>
    <path d="M-72 82 Q0 142 72 82 Z" fill="#1a1033"/>
    <path d="M-30 100 Q0 128 30 100 Q0 112 -30 100 Z" fill="#ff7a93"/>
  </g>
  <g transform="translate(400 455) scale(0.6)">
    <ellipse cx="0" cy="150" rx="26" ry="64" fill="#ffffff" opacity="0.6"/>
    <path d="M-175 44 Q-70 8 -22 34 L-22 88 Q-96 96 -175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M175 44 Q70 8 22 34 L22 88 Q96 96 175 72 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <path d="M-34 84 L-82 134 L-12 118 Z M34 84 L82 134 L12 118 Z" fill="#ff7ad9" stroke="#1a1033" stroke-width="9" stroke-linejoin="round"/>
    <ellipse cx="0" cy="0" rx="78" ry="112" fill="#3ff0ff" stroke="#1a1033" stroke-width="10"/>
    <ellipse cx="0" cy="-38" rx="36" ry="44" fill="#c8f8ff" stroke="#1a1033" stroke-width="8"/>
    <circle cx="-12" cy="-44" r="7" fill="#1a1033"/>
    <circle cx="12" cy="-44" r="7" fill="#1a1033"/>
    <path d="M-12 -26 Q0 -16 12 -26" stroke="#1a1033" stroke-width="5" fill="none" stroke-linecap="round"/>
  </g>
  <g font-family="Impact, 'Arial Black', Haettenschweiler, sans-serif" font-weight="900" text-anchor="middle" stroke-linejoin="round" paint-order="stroke">
    <text x="400" y="645" font-size="120" fill="#ffffff" stroke="#2a1060" stroke-width="16">NEON RUSH</text>
    <text x="400" y="735" font-size="68" fill="#ffe14d" stroke="#2a1060" stroke-width="10">STORM BOSSES</text>
  </g>
</svg>
```
Fonts: `Impact` is present on the owner's Mac; if the renderer falls back to a thin font, replace the family list with the bundled Orbitron approach documented in `games/neon-rush-stages/assets/README.md`.
Then `npm run covers -- neon-rush-stages`.

**Verification**
Run: `npm run covers -- neon-rush-stages && npm run build:site && ls -l games/neon-rush-stages/store`

Confirm:
- The three PNGs exist at 1920x1080, 800x1200 and 800x800 (the script prints each path and fails on a wrong size).
- Open each PNG: logo fully legible at thumbnail size (view it at 25 %), face and plane centred, no cropping, no border; the lobby card in `dist/site/index.html` shows the new cover.
- The owner reviews and approves the covers (CTR is a Basic Launch metric, so this is the store front door).
- `git status` shows only the five intended files.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/store games/neon-rush-stages/public/cover.svg && git commit -m "chore(neon-rush-stages): 🎨 bright store covers with Stormling and the chubby plane" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 62: Preview videos showing a boss entrance and a clear within 20 seconds
**Exception Type:** Generated code (MP4s recorded from the local build by `npm run store-video`)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: a recorded video has no unit-testable value; the script validates codec, size and duration itself (`videoProblems`).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/store/record.json`
- Output (not committed, `dist/` is gitignored): `dist/store/neon-rush-stages/*.mp4`

**Implementation**
`store/record.json` drives the recording (same fields as `games/dodge-drop/store/record.json`): god mode so the hits are harmless, onboarding skipped, stage 4 selected with a Shield Core and Shield Stack already bought, then three warps put the boss entrance, a late phase and the clear inside the 19.9 s the portals allow (boss entrance about 2 s after the start, clear banner at about 11 s, results by about 14 s):
```json
{
  "initScript": "Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false }); window.__dd = { god: true }; localStorage.setItem('gk:neon-rush-stages:onboarding', JSON.stringify({ shown: 2, completed: true })); localStorage.setItem('gk:neon-rush-stages:stages', JSON.stringify({ v: 1, unlocked: 5, selected: 4, medals: { 1: 3, 2: 3, 3: 3 }, fails: {} })); localStorage.setItem('gk:neon-rush-stages:workshop', JSON.stringify({ shield: 3, shieldStack: 3 }));",
  "warmupMs": 1500,
  "afterStartScript": "window.__dd.warp(58); setTimeout(() => window.__dd.warp(24), 5000); setTimeout(() => window.__dd.warp(30), 11000);"
}
```
Timeline check (stage 4: starts at clock 230, boss 290 to 335): `warp(58)` puts the clock at 288, the boss banner starts 2 s later; the second warp lands inside boss phase 2 at about clock 317, the third passes 335 and the clear banner, burst and results follow. If the owner prefers the final boss, change `selected` to 5 and the warps to `warp(68)`, `warp(30)`, `warp(36)` (stage 5: starts 310, boss 370 to 424).
Run `npm run store-video -- neon-rush-stages`. It records portrait and landscape, encodes the two MP4s (1080x1620 and 1920x1080), and prints `[store-video] <path>` or `FAIL <path>: <problems>`.

**Verification**
Run: `npm run build:local && npm run store-video -- neon-rush-stages`

Confirm:
- Both MP4 paths print without `FAIL` (size, codec and the 20 s cap are checked by `videoProblems`).
- Watch each file or extract frames at 1 s, 5 s, 10 s, 14 s: the boss is visible and legible, the clear moment shows, the bar and banners are not clipped, no console error overlay, the game frame is never cropped.
- The owner reviews and approves the videos.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/store/record.json && git commit -m "chore(neon-rush-stages): 🎬 store video recording script" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 63: Store description that opens with the character hook (en + zh-TW)
**Exception Type:** Configuration-only (manifest text)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: copy is judged by the owner; the manifest shape is still validated by `identity.test.ts` and `validateManifest`, which must stay green. The current text still says "three stages".
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/game.json`

**Implementation**
Rewrite `description` (hook line first, then features, then controls; the New-category research shows hooks lead the winning descriptions) and update `instructions` for five stages and the Workshop:
```json
  "description": {
    "en": "A storm of grumpy cloud bosses is blocking the night sky, and only one chubby little plane can get through. Fly five stages, beat the boss at the end of each, then spend your star coins on shields and upgrades to take on the stormiest bosses yet. Drag to dodge, graze clouds to charge shields, and try again for free as often as you like.",
    "zh-TW": "一群愛生氣的雲朵首領擋住了夜空，只有一架胖胖小飛機能飛過去。闖過五個關卡、打敗每關結尾的首領，再用星星升級護盾與磁鐵，挑戰最猛的風暴首領。拖曳閃避、擦邊集氣得護盾，失敗了可以無限次免費重來。"
  },
  "instructions": {
    "en": "Drag anywhere to move left and right (arrow keys or A / D work too; on phones you can turn on tilt). Survive the stage and then the boss: its bar drains while you stay alive. Slip close past clouds to charge the graze gauge: every 8 near misses give a shield. Collect stars and spend them in the Shop on upgrades; the stage banner shows the power each stage recommends. Space or Enter plays again.",
    "zh-TW": "在畫面任意處拖曳左右移動（也可用方向鍵或 A / D；手機可開啟陀螺儀）。撐過關卡再撐過首領：只要活著，首領的血條就會下降。貼近雷雲擦邊可以集氣，每 8 次擦邊得到一個護盾。收集星星到商店升級；關卡開場會顯示該關建議的戰力。按空白鍵或 Enter 再玩一次。"
  },
```
Keep `title`, `tags`, `orientation`, `controls`, `cover`, `targets`, `releases` unchanged (Task 64 owns the CrazyGames block).

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts packages/game-kit && npm run typecheck && npm run build:site`

Confirm:
- The manifest still validates (identity test) and the lobby card builds.
- The owner reads both descriptions; the first sentence is the hook and names the character (the plane) and the threat (cloud bosses).
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/game.json && git commit -m "docs(neon-rush-stages): 📝 character-hook store description and five-stage instructions" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`


### Phase P4: Pre-submission gate (the owner submits) - G6-G9

Goal of the phase: run the platform checklist, measure a real playtest, set the version to 1.0.0 and hand over to `/publish-crazygames`, which stops before Submit. The checklist, viewport spec, playtest and submission tasks are PROPOSED EXCEPTIONS (process and human judgement); the manifest and version changes are normal TDD tasks against `identity.test.ts`.

#### Task 64: CrazyGames target and store block in the manifest
**Goal:** Prove the manifest targets the site and CrazyGames, validates, declares the Arcade category, 1-5 tags, SDK progress save and controls text, so the portal build and `publish:prep` can use it.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/game.json`
- Test: `games/neon-rush-stages/src/identity.test.ts` (existing Task 2)

**RED - Write Failing Test**
Context: `validateManifest` (`packages/game-kit/src/manifest.ts`) requires `store.crazygames` with `category` from the CrazyGames list, 1-5 `tags` and `progressSave` when the `crazygames` target is declared; `scripts/publish-payload.ts` reads `store.controls` and `store.crazygames`.
In `identity.test.ts` change the first test: rename it to "is a valid manifest with its own slug, version 0.1.0 and the site and CrazyGames targets" and replace `expect(manifest.targets).toEqual(['site']);` with `expect(manifest.targets).toEqual(['site', 'crazygames']);`, then add:
```ts
  it('has the CrazyGames store block: Arcade, 1-5 tags, SDK progress save, controls text, no release recorded yet', () => {
    expect(manifest.store).toMatchObject({ crazygames: { category: 'Arcade', progressSave: 'sdk' } });
    const store = manifest.store as { crazygames: { tags: string[] }; controls: { en: string } };
    expect(store.crazygames.tags.length).toBeGreaterThanOrEqual(1);
    expect(store.crazygames.tags.length).toBeLessThanOrEqual(5);
    expect(store.controls.en).toContain('Drag');
    expect(manifest.releases).toEqual({});
  });
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expected ["site"] to deeply equal ["site","crazygames"]` and `toMatchObject` fails on the missing `store`
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `game.json` set `"targets": ["site", "crazygames"]` and add (same shape as `games/dodge-drop/game.json`):
```json
  "store": {
    "controls": {
      "en": "- Drag left or right with the mouse or your finger to move\n- Arrow keys or A / D to move\n- On phones, tilt control can be turned on in the game\n- Space or Enter to play again after a run"
    },
    "crazygames": {
      "category": "Arcade",
      "tags": ["Avoid", "Boss", "Skill", "Upgrades", "2D"],
      "progressSave": "sdk"
    }
  },
```
Why these tags (tunable, owner may swap): they name the loop the New-category games with the best retention share (dodge, boss, upgrades, skill) and stay at 5, the portal maximum; `progressSave: "sdk"` because the game saves stage unlocks and the Workshop (70 of 70 New-category games save).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts packages/game-kit && npm run typecheck && npm run build:portals && npm run test:portals && npm run publish:prep -- neon-rush-stages`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run build:portals` builds `dist/portals/crazygames/neon-rush-stages` and `check-artifact` passes (only the allowed SDK host, relative paths, size within the 10 MB cap).
- `npm run test:portals` is green (the new game boots with the fake CrazyGames SDK).
- `npm run publish:prep -- neon-rush-stages` exits 0 and writes `dist/publish/neon-rush-stages-crazygames.json` (it needs the covers and videos from Tasks 61-62; if it lists missing files, finish those first).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/game.json games/neon-rush-stages/src/identity.test.ts && git commit -m "feat(neon-rush-stages): ✨ CrazyGames target and store block in the manifest" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 65: Viewport, orientation, save and onboarding verification spec
**Exception Type:** Configuration-only (a verification-only e2e spec; it is expected to pass on its first run because it pins behavior that already exists, so it has no honest RED)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: gap rows G6-G8 (orientation, SDK save, onboarding) are "None" after the existing plan, and the CrazyGames hand review judges 800x450 legibility; a spec pins them so a later change cannot silently break them. `e2e/crazygames-viewport.spec.ts` only covers dodge-drop.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `e2e/neon-rush-stages-viewport.spec.ts`
- Modify: `package.json` (`test:smoke` list: add the new spec)

**Implementation**
```ts
// e2e/neon-rush-stages-viewport.spec.ts
// CrazyGames requires legibility in 16:9 iframes from 800x450 to 1920x1080 and on phones; the game plays in both orientations.
import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './fixtures/onboarding.ts';

const SLUG = 'neon-rush-stages';
const GAME = `http://localhost:5180/${SLUG}/`;
type Frame = { mode: 'portrait' | 'landscape'; width: number; height: number; fieldX: number; dispW: number; zoom: number };
type GK = { frame?: Frame; activeScenes: string[] };
type Hud = { name: string; x: number; fontPx: number; inField: boolean }[];
function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}
const gk = (page: Page) => page.evaluate(() => (window as unknown as { __gk: GK }).__gk);
const ready = (page: Page) => page.waitForFunction(() => (window as unknown as { __gk?: GK }).__gk?.activeScenes.includes('GKTitle'));

for (const s of [{ name: '800x450', w: 800, h: 450 }, { name: '907x510', w: 907, h: 510 }, { name: '1920x1080', w: 1920, h: 1080 }]) {
  test(`landscape frame at ${s.name} and all five title chips inside the canvas`, async ({ page }) => {
    const errors = watch(page);
    await skipOnboarding(page, SLUG);
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.goto(GAME);
    await ready(page);
    expect((await gk(page)).frame?.mode).toBe('landscape');
    const box = (await page.locator('canvas').boundingBox())!;
    expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.02);
    const chips = await page.evaluate(() => (window as unknown as { __ddTitle: { chips: { x: number; y: number }[] } }).__ddTitle.chips);
    expect(chips).toHaveLength(5);
    const f = (await gk(page)).frame!;
    for (const c of chips) {
      expect(c.x).toBeGreaterThan(0);
      expect(c.x).toBeLessThan(f.width);
      expect(c.y).toBeGreaterThan(0);
      expect(c.y).toBeLessThan(f.height);
    }
    expect(errors).toEqual([]);
  });
}

test('portrait phone: the portrait frame is used and a run starts with one tap', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(GAME);
  await ready(page);
  expect((await gk(page)).frame).toMatchObject({ mode: 'portrait', width: 720, height: 1280 });
  await page.mouse.click(187, 133); // empty space above the chips starts the selected stage
  await page.waitForFunction(() => (window as unknown as { __gk: { state: string } }).__gk.state === 'playing');
  expect(errors).toEqual([]);
});

test('landscape at 800x450: every HUD text is at least 14 CSS px and readable text sits in a side panel', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await page.setViewportSize({ width: 800, height: 450 });
  await page.goto(GAME);
  await ready(page);
  await page.mouse.click(400, 225); // tap anywhere on the title starts the run (same point as the dodge-drop spec)
  await page.waitForFunction(() => (window as unknown as { __gk: GK }).__gk.activeScenes.includes('Play'));
  const { hud, frame, scale } = await page.evaluate(() => {
    const w = window as unknown as { __gk: GK; __dd: { hud(): Hud } };
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    return { hud: w.__dd.hud(), frame: w.__gk.frame!, scale: c.width / w.__gk.frame!.width };
  });
  expect(hud.length).toBeGreaterThan(0);
  for (const h of hud) {
    expect(h.fontPx * scale, `${h.name} font in CSS px`).toBeGreaterThanOrEqual(14);
    const insideField = h.x >= frame.fieldX && h.x <= frame.fieldX + frame.dispW;
    if (!h.inField) expect(insideField, `${h.name} must be in a side panel`).toBe(false);
  }
});

test('progress survives a reload: the unlocked stages and the selected stage come back', async ({ page }) => {
  await skipOnboarding(page, SLUG);
  await page.addInitScript(([slug]) => {
    if (!localStorage.getItem(`gk:${slug}:stages`)) localStorage.setItem(`gk:${slug}:stages`, JSON.stringify({ v: 1, unlocked: 3, selected: 3, medals: { 1: 3, 2: 2 }, fails: {} }));
  }, [SLUG]);
  await page.goto(`${GAME}?layout=portrait`);
  await ready(page);
  await page.reload();
  await ready(page);
  const t = await page.evaluate(() => (window as unknown as { __ddTitle: { selected: number; chips: { locked: boolean }[] } }).__ddTitle);
  expect(t.selected).toBe(3);
  expect(t.chips.map((c) => c.locked)).toEqual([false, false, false, true, true]);
});
```
Notes: the two helpers are copied on purpose (Playwright must not import one spec file from another). Add ` e2e/neon-rush-stages-viewport.spec.ts` to the `test:smoke` list in `package.json` after `e2e/neon-rush-stages.spec.ts`.

**Verification**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages-viewport.spec.ts`

Confirm:
- All specs pass; the 800x450 HUD legibility test is the gate the CrazyGames reviewers apply by hand.
- `npm run test:smoke` still passes with the new spec in its list.
- Screenshots at 800x450, 907x510 and 1920x1080 (title, stage 1 play, stage 5 boss, results) are saved to the scratchpad for the owner.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages-viewport.spec.ts package.json && git commit -m "test(neon-rush-stages): ✅ viewport, orientation, save and legibility checks for the portal" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 66: Run the CrazyGames checklist end to end (no submit)
**Exception Type:** Configuration-only (a manual and scripted gate; it changes only the notes file)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: the checklist `docs/specs/game-platform/checklists/crazygames.md` mixes scripted checks with owner-only steps (Preview tool, ad behavior, phone via QR), so it is a process, not testable code.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `docs/specs/neon-rush-stages/release-notes.md` (add a "CrazyGames gate" section with the evidence; the file exists from existing Task 37)

**Implementation**
Run, in order, and paste the real output tails into the "CrazyGames gate" section:
1. `npm run build:portals` (the scripted half of the checklist: only the CrazyGames adapter, no foreign hosts, relative paths, size within the 10 MB cap, gameplay start/stop wiring).
2. `npm run test:portals`.
3. `npm run publish:prep -- neon-rush-stages` (writes `dist/publish/neon-rush-stages-crazygames.json`; exit 0 only when covers, videos, form values and the unzipped upload folder are all present).
4. `du -sh dist/portals/crazygames/neon-rush-stages` and `find dist/portals/crazygames/neon-rush-stages -type f | wc -l` (limits: size under 20 MB, files under 1500; the first-gameplay budget is 10 s on a mid phone).
5. Screenshots at 800x450, 907x510, 1920x1080 and a portrait phone (Task 65 saves them) reviewed against the checklist lines on legibility, no borders, no external links.
6. OWNER steps (the agent asks and records the answers, never ticks them): open the CrazyGames Preview tool with the uploaded build and check the midgame ad (pause and mute at `adStarted`, resume at `adFinished` / `adError`), the rewarded ad (reward only after `adFinished`), play with an ad blocker on, play once on a real phone through "Show QR Code", and confirm the Progress Save option is ticked at submission (exact toggle location is UNVERIFIED in the checklist).
7. Listening check: the owner plays one full stage 5 attempt with sound on (boss music, no clipping, mute button works).
Record pass or fail per line; a failed line becomes a fix task before Task 67.

**Verification**
Run: `npm run build:portals && npm run test:portals && npm run publish:prep -- neon-rush-stages`

Confirm:
- Every scripted line passes and is pasted; every owner line has the owner answer written next to it with the date.
- No line says UNVERIFIED without the owner having looked at it.
- Nothing was submitted and no Terms/PEGI box was ticked.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add docs/specs/neon-rush-stages/release-notes.md && git commit -m "docs(neon-rush-stages): 📝 record the CrazyGames checklist run" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 67: Owner and friends playtest with a go / no-go gate
**Exception Type:** Configuration-only (owner-run process with a measurement sheet; no code)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: Basic Launch metrics (average play time 10+ min, D1 10-15 %) can only be measured after launch, so a small playtest is the proxy; it is human and cannot be automated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `docs/specs/neon-rush-stages/release-notes.md` (a "Playtest" section with the sheet and the verdict)
- Modify (only if the gate fails): `games/neon-rush-stages/src/stages.ts`, `src/stagePower.ts`, `src/bossScript.ts` (data rows only)

**Implementation**
Procedure (the owner plus 2-3 friends, each on their own phone or laptop, fresh save, the live site build from Task 39 plus the current commits served locally if newer):
1. Each player plays freely for as long as they like; the owner times with a stopwatch: time to first boss clear, total session minutes (until they stop), the stage they stopped at, and whether they bought upgrades.
2. Record one row per player in `release-notes.md`:
```text
| player | device | time to stage 1 clear | tries on stage 1 | total session min | furthest stage | upgrades bought | wanted to continue? |
```
3. Gate (from the approved plan): the MEDIAN total session is at least 10 minutes AND every player cleared stage 1 within 3 tries. Also note where players quit (a stage, a boss, the results screen).
4. If the gate fails, tune DATA ONLY and play again: easier or harder = boss `speedMul` in `bossScript.ts`, `RECOMMENDED_POWER` in `stagePower.ts`, `firstClearCoins` / `replayCoins` / `clouds` in `stages.ts`, and the matching `economySim.ts` constants so the simulation stays honest. After every edit run `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages` (fairness must stay green; the assist and Boss Aid stay on) and repeat the playtest.
5. Write the verdict (go / no-go, numbers) in the notes and in `docs/STATUS.md`.

**Verification**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages && npm run typecheck`

Confirm:
- The sheet has one row per player with real numbers; the verdict states whether both gate conditions hold.
- If data was tuned: the suite above passes and the second playtest round is recorded.
- No source other than the data rows listed was touched.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add docs/specs/neon-rush-stages/release-notes.md docs/STATUS.md games/neon-rush-stages/src && git commit -m "docs(neon-rush-stages): 📝 playtest results and go decision" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 68: Version 1.0.0 for the first CrazyGames submission
**Goal:** Prove the manifest carries version 1.0.0 (the single release-number decision of this plan) so `publish:prep` accepts it.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/game.json`
- Test: `games/neon-rush-stages/src/identity.test.ts`
- Modify: `docs/specs/neon-rush-stages/release-notes.md`

**RED - Write Failing Test**
In `identity.test.ts` change the version assertion (whatever `0.1.x` value it holds after owner-feedback iterations) to `1.0.0` and its test title to "... version 1.0.0 and the site and CrazyGames targets":
```ts
    expect(manifest.version).toBe('1.0.0');
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expected "0.1.0" to be "1.0.0"` (or the current 0.1.x)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `game.json` set `"version": "1.0.0"`. In `release-notes.md` set the version line to 1.0.0 and add: "1.0.0 = the first CrazyGames submission (5 stages, upgrade-gated progression, bright covers); submitted by the owner on <date>". The workspace `package.json` version stays `0.1.0` (dodge-drop does the same).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts && npm run typecheck && npm run build:portals && npm run publish:prep -- neon-rush-stages`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `publish:prep` exits 0 for version 1.0.0 (it refuses a version already submitted; `releases` is empty, so nothing blocks).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/game.json games/neon-rush-stages/src/identity.test.ts docs/specs/neon-rush-stages/release-notes.md && git commit -m "chore(neon-rush-stages): 🔖 version 1.0.0 for the CrazyGames submission" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 69: Final verification, push and `/publish-crazygames` (the owner clicks Submit)
**Exception Type:** Configuration-only (owner-gated release process; no code)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Reason: submission is an irreversible external action; per the project rules Claude never clicks Submit and the owner confirms each step. The only repo changes are the release status and the push.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/game.json` (`releases.crazygames`, written by `npm run mark-released`)
- Modify: `docs/STATUS.md` (one line: submitted, version 1.0.0, date)

**Implementation**
1. A fresh agent (not the author) runs Task 47 and Task 56 once more on the final commit (`npm run typecheck`, `PROPERTY_SEEDS=300 npm test`, `npm run test:smoke`, `npm run test:rwd`, `npm run test:site`, `npm run test:portals`) and reports the real tails; a blocked command means STOP and report BLOCKED.
2. Push once: `git push origin master`. The local pre-push hook runs `npm run typecheck && npm test && npm run test:smoke`; never `SKIP_PREPUSH`. Then `gh run watch` on the `deploy.yml` run and confirm live (memory rule: a passing hook is not "live"): `curl -s https://kyoangel.github.io/game_kyo/neon-rush-stages/ | grep -c "Storm Bosses"` is at least 1 and `gh run list --workflow deploy.yml --limit 1` shows success.
3. Run `/publish-crazygames neon-rush-stages`. The skill prepares the build, covers and videos and fills the portal in Chrome, and STOPS before Submit with a summary of every field.
4. The owner reviews the filled form (name, description hook, category Arcade, tags, orientation, progress save ticked, covers, videos) and clicks Submit themselves. Claude never ticks Terms/PEGI and never clicks Submit.
5. After the owner confirms the submission: `npm run mark-released -- neon-rush-stages crazygames submitted`, add the one-line entry to `docs/STATUS.md`, commit and push (hook as above).
6. Within about 3 weeks of Basic Launch: record average play time, D1 and CTR from the developer portal in `release-notes.md` against the benchmarks in the research (10+ min, D1 10-15 %, CTR top 20 %); on approval `npm run mark-released -- neon-rush-stages crazygames basic`, on rejection `... rejected --reason "<text>"`.

**Verification**
Run: `git status --short && gh run list --workflow deploy.yml --limit 1 && npm run release-status`

Confirm:
- The worktree is clean after the push, the deploy run is green and the live URL answers.
- `npm run release-status` lists neon-rush-stages as `crazygames: submitted` at 1.0.0 only after the owner confirmed the click.
- Neon Rush (dodge-drop) is unchanged: `git diff --stat bc3a3a6 -- games/dodge-drop` is empty.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/game.json docs/STATUS.md && git commit -m "chore(neon-rush-stages): 🚀 mark the CrazyGames submission" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

---

## Testing Strategy
- Unit tests (vitest, colocated, all pure): `chipLayout` (fit and no overlap for 1-5 chips, both orientations), strings (en and zh-TW keys for stage 4-5, bosses and the power texts), `stageLook` (five distinct tints, alpha cap), `bossScript` (late boss lengths, rests, speed order, patterns plannable), `stages` (five rows, clock overlap, surge placement, 8 s settled speed before every boss, clouds and coins rise), `scheduleStage` (every property loop now covers five stages: way through for every seed, assist variants, pruner under 5 %, determinism, incremental planning; plus late-stage clouds and speed), `stageSave` (unlock chain 1 to 5, last stage keeps you on it, stage 5 death), `stagePower` (weights, clamps, recommendation table, gap, advice, text), `almostThere` (power hook rules and ranking), `economySim` (10-20 minute full clear, gate by upgrades, no stage needs upgrades for a skilled player, 30 % poorer economy, determinism), `bossMood` (priority and faces), `identity` (CrazyGames target, store block, version).
- Integration tests: `SpawnScheduler` end to end for stages 4 and 5 (ramp -> boss -> stop) inside `scheduleStage.test.ts`; `settleRun` unchanged (stage coins come from the new rows); `scripts` suites (`build-portals`, `publish-payload`, `check-artifact`) via `npm run build:portals`, `npm run test:portals` and `npm run publish:prep`.
- E2E tests (Playwright): five title chips (count-agnostic chip test), title power line, banner power line, results power hook after an under-powered boss death, stage 5 final clear with all-clear results, the viewport / orientation / save spec at 800x450, 907x510, 1920x1080 and a phone.
- Property tests run at `PROPERTY_SEEDS=100` in CI and `PROPERTY_SEEDS=300` for the independent verification tasks (47, 56, 69).
- Manual, owner-run: art screenshots (58-60), covers and videos (61-62), CrazyGames Preview tool, ad behavior, real phone, listening check (66), friend playtest (67), Submit (69).
- Tasks 47 and 56 are independent-verification tasks (AGENTS.md: never self-verify), not implementation tasks: they write no code, so they carry no RED/GREEN/COMMIT steps and need no exception approval (same shape as Task 30 of the existing plan).

## Recommended Delivery Path
**E2E path.** The work is user-facing UI across several layers (stage data -> scheduler -> save -> title / banner / results), with player-visible progression and a CrazyGames submission at the end. Pure modules are unit-tested first; every scene change is driven by a failing Playwright spec (Tasks 46, 52-54).

## Risks & Mitigations
- **Risk**: A late boss is unfair or too hard (stage 4-5 at speed 0.9 / 0.92 with fences and pincers under surges). -> Mitigation: the same `firstDeadEnd` pruner and the 300-seed property tests with and without the assist; tuning ladder in Tasks 44-45 (boss `speedMul`, pincer to wall, fewer fences, lower `clouds.bolt`); Boss Aid and the assist stay.
- **Risk**: Upgrade gating feels grindy or makes late stages impossible for skilled players. -> Mitigation: recommendations stay at most 70 % of a maxed workshop; the simulation asserts a skilled player has at least 10 % per try on every stage at power 0; every number is data and the playtest (Task 67) decides.
- **Risk**: The economy simulation is a model, not the game. -> Mitigation: it uses the real formulas and constants it can import; the playtest is the real measurement; if they disagree, edit `economySim.ts` constants to match the playtest and re-run the suite.
- **Risk**: Five chips crowd the title in landscape (the left column grows by one row). -> Mitigation: pure layout test, row gaps derived from chip and pip sizes, screenshots at 3 sizes reviewed by the owner (Tasks 41, 45, 52).
- **Risk**: 2D still judged below the New-category art bar. -> Mitigation: P3 screenshots reviewed by the owner before the checklist; 3D remains a later option outside this plan.
- **Risk**: Rejected again for "overall quality". -> Mitigation: the Task 66 checklist, the Task 67 playtest gate and the owner's Preview-tool pass happen before any submission; resubmission would be a new submission with a written change list.
- **Risk**: Basic Launch metrics (play time, D1, CTR) are only measurable after launch. -> Mitigation: the friend playtest is the proxy; Task 69 records the real numbers against the benchmarks.
- **Risk**: The parent plan changes before Task 40 (names, signatures). -> Mitigation: this plan cites the parent task of every API it touches; re-read those code blocks before starting, and fix the quoted names (not the intent) if they moved.

## Open questions / tuning

Every number below is data with a default; none blocks execution. The first column says where it lives.

| # | Where | Default | Why (one line) |
|---|---|---|---|
| 1 | `stages.ts` stage 4 window | `clockStart` 230, ramp 60 s, boss 290-335 | Starts 20 s before stage 3 ends; surges at 240 / 270 in the ramp and 300 / 330 as authored boss beats. |
| 2 | `stages.ts` stage 5 window | `clockStart` 310, ramp 60 s, boss 370-424 | Starts 25 s before stage 4 ends; surges at 330 / 360 in the ramp and 390 / 420 in the boss. |
| 3 | `bossScript.ts` phase lengths | Sleet Serpent 15/15/15 (45 s), Eclipse Colossus 15/18/21 (54 s) | Longest boss last; 15/18/21 keeps both phase banners clear of the 390 s and 420 s surge warnings. |
| 4 | `bossScript.ts` `speedMul` | 0.9 and 0.92 | Just above Gloom Whale, below 1 so authored lanes keep stage 3 headroom; first lever if a fairness guard fails. |
| 5 | `bossScript.ts` pattern lists | see Task 44 | Only existing generators; `fence`/`pincer` share rises per boss (1 of 9, 5 of 13, 10 of 14 entries). |
| 6 | `stages.ts` `clouds` | 0.30 / 0.15 and 0.35 / 0.20 | A small step over stage 3 (0.25 / 0.12): pressure from swaying clouds and thunder columns, not speed (speed is capped from clock 116 s). |
| 7 | `stages.ts` coins | first clear 150 / 220, replay 22 / 30 | Continues the 30 / 60 / 100 curve (about 1.5x the stage before) so upgrades stay affordable. |
| 8 | `stagePower.ts` `POWER_WEIGHT` | shield 2, shieldStack 3, startShield 2, magnet 1, luck 1, grazeCharge 2 (max 51) | Survival value per level: more shields held counts most, pickup helpers least. |
| 9 | `stagePower.ts` `RECOMMENDED_POWER` | 0 / 6 / 14 / 24 / 34 | About 0 / 12 / 27 / 47 / 67 % of a maxed workshop; never above 70 % so skill decides. |
| 10 | `stagePower.ts` `ADVICE_MAX_STEPS` and hook rank | 3 levels, `frac = min(0.5, gap / recommended)` | One visit to the Workshop (at most 77 coins at the start); a big gap ranks behind a boss that was seconds from falling. |
| 11 | `economySim.ts` `SIM`, `HARDNESS`, `SKILL` | gain 0.015 per power point, hardness 0.10-0.34, skill 0.6 / 0.8 / 1.0, 50 % of the stage per failed try, 8 s between tries, 0.08 stars per second, rank x1.1, 6 mission coins per try | Calibrated in a scratch run to average 13.8 min, weak 16.9, skilled 13.8, no-upgrade average 41 min; re-calibrate from the playtest. |
| 12 | `chipLayout.ts` | rows 72 px (portrait) / 84 px (landscape) apart | Chip half-height + pip + air; the overlap test enforces it. |
| 13 | `stageLook.ts` | frost `0x8fe3ff` @ 0.16, eclipse `0x4a1a5e` @ 0.30, then brightened in Task 59 | Light icy sky and the darkest look, both under the 0.4 cap. |
| 14 | Names | Frozen Gale / Eclipse Peak, Sleet Serpent / Eclipse Colossus (zh-TW 冰霜氣旋 / 日蝕之巔, 冰霰蛇 / 日蝕巨靈) | Original, no existing-game IP; the owner may rename (strings only). |
| 15 | `game.json` store block | category Arcade, tags Avoid / Boss / Skill / Upgrades / 2D, progress save sdk | Mirrors dodge-drop's accepted shape; tags name the retention loop of the New-category leaders. |
| 16 | Playtest gate | median session at least 10 min, everyone clears stage 1 within 3 tries | From the approved plan and the Basic Launch benchmark; if missed, tune data and repeat. |
| 17 | Is the final boss 54 s too long for a 1.5-minute stage rhythm? | Keep (114 s stage) | The climax is the longest; shorten phase 3 (21 to 18 s) if the playtest says so, then re-run Task 45's guards. |

## Success Criteria
- [ ] `STAGES` has five rows and `BOSSES` five entries; the title fits five chips in portrait and landscape; the unlock chain runs 1 to 5 and stage 5 ends in the all-clear results.
- [ ] `PROPERTY_SEEDS=300 npm test` green: a way through always remains for all five stages (ramp + boss) with and without the assist; boss pruning under 5 %; deterministic per seed (Tasks 47, 56, 69, by a fresh agent).
- [ ] Title and stage banner show recommended and current power; an under-powered boss death shows "Upgrade <name> to Lv <n> to beat <boss>" in en and zh-TW.
- [ ] `economySim.test.ts` green: average player 10-20 minutes, gate by upgrades (over 30 minutes unbought), skilled player at least 10 % per stage at power 0.
- [ ] Boss expressions, late-boss art, brighter palettes, clear bursts and coin fly reviewed and approved by the owner (Tasks 58-60); bright covers and preview videos approved (61-62); description opens with the character hook (63).
- [ ] `npm run build:portals`, `npm run test:portals`, `npm run publish:prep -- neon-rush-stages` pass; the CrazyGames checklist is recorded with the owner's Preview-tool, ad, ad-blocker and phone answers (Task 66).
- [ ] Playtest gate met (median session at least 10 minutes, stage 1 cleared by everyone within 3 tries) and recorded (Task 67).
- [ ] Version `1.0.0` (Task 68); pushed with the pre-push hook (never `SKIP_PREPUSH`), deploy green, live site confirmed; `/publish-crazygames neon-rush-stages` stopped before Submit; the owner clicked Submit; `mark-released` recorded `submitted` (Task 69).
- [ ] `git diff --stat bc3a3a6 -- games/dodge-drop` is empty throughout.

## Progress log
(the commander appends one entry per executed batch: tasks done, commits, test counts, deviations.)
