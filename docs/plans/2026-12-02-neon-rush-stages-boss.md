# Neon Rush: Storm Bosses (stages + boss, new game `neon-rush-stages`) Implementation Plan

> **For Agent:** Execute this plan task-by-task. Follow each step exactly, verify test results before proceeding, and commit after each task.
> **TDD Rule:** No production code without a failing test first.
> **Dispatch note (AGENTS.md):** Executing agents must NOT call Agent/Workflow/Task (every task repeats this). Independent verification (Phases 4 and 6) is done by a fresh agent dispatched by the commander, never by the author. Reviewers run inline (project memory: no background reviewer subagents).
> **Commit trailer:** every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (shown as a second `-m` in each COMMIT step). Commit locally after each task; push once, at the end (Task 39). Never `SKIP_PREPUSH`.
> **Do not touch `games/dodge-drop`.** Neon Rush (endless) stays exactly as it is. The only shared code that changes is `packages/game-kit` (opt-in, additive) plus tiny generic edits to `scripts/`, `e2e/fixtures/`, `package.json` (Tasks 3-4) and the additive kit opt-ins (Tasks 18-19).

**Goal:** Build a new game, working title "Neon Rush: Storm Bosses" (slug `neon-rush-stages`), where the player flies three timed stages (55-60 s ramp, then a 30-45 s survive-the-script boss with a visible bar), restarts a failed stage for free, and unlocks the next stage by beating the boss.
**Architecture:** Copy the needed dodge-drop modules into `games/neon-rush-stages` (shares only `packages/game-kit`). A stage is a window on the existing difficulty clock (`StageDef`), so `SpawnScheduler` + `firstDeadEnd` keep guaranteeing "a way through always remains"; the scheduler gets an opt-in stage mode (ramp, then an authored 3-phase boss script, then stop). Pure, vitest-tested modules (`stages`, `bossScript`, `stageClouds`, `stageSave`, `stageProgress`, `almostThere`, `stageBanners`) feed thin Phaser rendering code.
**Tech Stack:** TypeScript, Phaser 3, vitest (colocated `*.test.ts`), Playwright e2e (`e2e/`), npm workspaces, `packages/game-kit`.
**Complexity Path:** `E2E path` (see Recommended Delivery Path).
**Status:** In progress (Tasks 12-21 done 2026-12-06; Tasks 22-24b done 2026-12-06; next: Task 25). Approved 2026-12-04. Owner decisions: name "Neon Rush: Storm Bosses" / slug `neon-rush-stages` confirmed; all PROPOSED EXCEPTION tasks (1, 4, 19, 20, 22, 23, 24, 27, 28, 35, 36, 37) approved under the exception contract; stage 3 keeps the 150-250 s clock (tune after playtest); every other open question uses its default (spec section 9).
**Superseded (2026-12-07):** Tasks 25-35 of this plan are superseded by `docs/plans/2026-12-07-neon-rush-stages-collect-boss.md` (20 s collect phase + named boss moves); Tasks 1-24b stay as built.

Spec (the design): `docs/specs/neon-rush-stages/stages-boss.md`. Research: `docs/specs/game-design/research-boss-stages.md` (section 8 = owner decisions). Superseded: Phases B-D of `docs/plans/2026-11-28-dodge-drop-pre-resubmit-zones-hooks-planes.md` (their results-hook, zone and release ideas are re-used below as Tasks 31 and 34 (results hooks), 25-29 (zone content as stage content) and 36-39 (release prep)).

---

## Requirements

### User Stories
- As a player, I want each run to be a stage with a boss at the end, so that surviving has a goal I can actually win.
- As a player who just died, I want to restart the same stage immediately and for free, so that dying is a short detour and not a punishment.
- As a player, I want a boss bar that shows how close I am to beating the boss, so that death feels like "I got to phase 3".
- As a player, I want to unlock the next stage by beating a boss and see a new sky and new cloud types, so that there is always something new to reach.
- As a collector, I want my 8 chubby planes, Chomp, graze shields, Shop, upgrades and boosts to work as before, so that the things I like are kept.
- As a struggling player, I want the game to help me after repeated failures (assist, Boss Aid), so that the first boss is beatable by anyone trying.
- As the owner, I want a separate new game and an untouched Neon Rush, so that nothing I already like breaks; and I want to play the build before any CrazyGames submission and click Submit myself.

### Acceptance Criteria
- Given the repo, when the new game is added, then `games/dodge-drop` has zero changes in `git diff --stat` and its tests, build and e2e still pass.
- Given the same browser origin, when both games save data, then keys are `gk:dodge-drop:*` and `gk:neon-rush-stages:*` and never collide (identity test).
- Given any seed 1..N (N = 300 nightly, 100 in CI) and any stage, when the stage is planned from its start clock to its end (ramp + boss), with or without the assist, then `firstDeadEnd` returns null.
- Given the boss script, when planned unpruned vs pruned, then fewer than 5 % of boss spawns are removed by the pruner (authored patterns are fair by construction).
- Given the same seed twice, when planned, then spawns (including swaying clouds and thunder columns) are identical.
- Given a run in stage s, when the difficulty clock reaches the end of the boss's phase 3 while alive, then the stage is cleared, blocks dissolve, a banner shows, and results open (no revive offered).
- Given a death in stage s, when the player taps Play again / Space / Enter, then stage s restarts from its start with no cost, and stage s+1 is never skipped to.
- Given a first clear of stage s, then stage s+1 unlocks, `selected` moves to it, the main button reads "Next stage", and stage coins (30/60/100 + medal steps) are paid once.
- Given 3 deaths in a row in one stage, when the next try starts, then the player begins with one free shield (Boss Aid); a clear resets the count.
- Given stage 2 or 3, when they play, then swaying clouds (stage 2+) and thunder columns (stage 3) appear and are drawn where they are hit-tested.
- Given en or zh-TW, when any new string key is read, then it exists in both languages (equal-keys test).
- Given portrait and landscape (720x1280, 1920x1080, 800x450), when results and the title render, then the Play again / Next stage button, hook lines, boost bar, Home button and stage chips do not overlap (screenshots).
- Given the release build, when the owner plays it, then Title -> Stage -> Boss -> Results -> Next stage works in both orientations and the live site serves the new game; Submit to CrazyGames is clicked by the owner only, later, as a new submission.

### Assumptions, Constraints, and Scope Boundaries
- In scope: new workspace, stage engine, 3 stages + 3 bosses, stage select/unlock/resume, medals/goals/missions/results redesigned, kit opt-ins (`scoreFormat: 'progress'`, `resultsText`, `resultsOwnsRetryHint`), release prep for the SITE. Out of scope: graze-damage / eat-the-attack bosses, stages 4-5 (data only, later), daily seed, new audio assets, third-party art, any save migration from dodge-drop, the CrazyGames submission itself (a separate plan; the game ships `targets: ["site"]` first), any database. No database change anywhere in this plan.
- Art is procedural Phaser Graphics (`generateTexture`) plus the shipped PNG backdrops/audio copied from dodge-drop (CC0, documented in its `assets/manifest.json`, copied with the files and re-verified by `check-assets`).
- Save isolation: platform prefix `gk:` + `SaveData` prefix `<slug>:`. Slug is `neon-rush-stages` (working; open question 1).
- Version: `0.1.0` at scaffold, unchanged through the phases (no bump task); iterations after owner feedback are `0.1.x`; `1.0.0` at the first CrazyGames submission (separate plan). This is the single "version bump once" decision.
- Pre-push hook runs `npm run typecheck && npm test && npm run test:smoke` (`docs/ci.md`). Typecheck may be red between Task 13 and Task 21 (the copied PlayScene still imports retired code); Tasks 12-21 are one local batch, committed task by task, not pushed.
- Owner plays before any CrazyGames step; Claude never clicks Submit. A rejected CrazyGames game is resubmitted as a NEW submission (this game is a new submission anyway).
- Line numbers below for dodge-drop code refer to the commit at plan time (`bc3a3a6`); the copy starts identical.

## Architecture Review

### Reusable components and similar implementations (dodge-drop, to be copied)
- Scheduler and fairness: `src/schedule.ts` (`SpawnScheduler.planOne:111`, `prune:127`, `inject:99`), `src/fairness.ts:43` (`firstDeadEnd`), `src/waves.ts` (`planWave`, `waveKindAt:32`, `Spawn:4`), `src/difficulty.ts` (clock curves), property-test pattern `src/schedule.test.ts:7-30` (`PROPERTY_SEEDS`).
- Run lifecycle: `src/PlayScene.ts` (`create` 214-421 incl. `__dd` hooks 299-345, `update:657`, `schedule:839`, `spawnBlock:897`, `updateMedals:1327`, `die:1404`, `revive:1538`, `updateGoal:1561`), `src/runSetup.ts:23` (`buildRunConfig`), `src/runState.ts`, `src/settle.ts:49` (`settleRun`), `src/results.ts:44` (`ddResults`), `src/titleExtras.ts:22` (title chips + missions).
- Meta that stays: `economy.ts` (8 skins, coins), `workshop.ts`, `boosts.ts`, `missions.ts`, `graze.ts`, `planeDesigns.ts`/`skyArt.ts`/`skinArt.ts` (chubby planes), Chomp art in `playArt.ts`, Shop (`ShopScene.ts`), audio files and `audioManifest.ts`.
- Retired in the copy: `medals.ts`, `goalBar.ts` (+tests), start tiers in `progression.ts`/`runSetup.ts`/`titleExtras.ts`.
- Kit: `packages/game-kit/src/session.ts` (`start:36`, `gameOver:44`, `retry:94` -> `gameplayStart/Stop`), `scenes/GameOverScene.ts:181-251` (results layout + retry), `scoreFormat.ts`, `defineGame.ts:23-45`.
- Registration: `scripts/lib/games.ts:8` (`loadGames`), `scripts/build-games.ts`, `scripts/build-site.ts:11`, `e2e/smoke.spec.ts:12`, `.github/workflows/deploy.yml:56` (`games/**`), `package.json:14` (`test:smoke` list), `scripts/check-assets.ts:40` (hard-coded to dodge-drop), `e2e/fixtures/onboarding.ts` (hard-coded slug), `templates/game/` (scaffold reference only).

### Affected layers and key data flow
1. Title: `stages` save -> `sanitizeStageSave` -> stage chips (`selected`) -> tap -> `kit.start()` (`gameplayStart`) -> `PlayScene`.
2. Run: `stageByNumber(selected)` -> `buildRunConfig({stage, bossAid})` -> `SpawnScheduler({startT: clockStart, stage})` -> ramp waves -> boss script -> end; `phaseAt(stage, t)` drives bar, banners, music mode, `bossReached`, and the win.
3. End: `RunState{stage, outcome, stats}` -> `kit.gameOver(progressScore)` (`gameplayStop`) -> `GameOverScene` (`resultsText` hook) -> `ddResults` -> `settleRun` (coins, stage outcome, assist, missions) -> save `stages`, coins, missions -> `almostThere` hooks -> Play again / Next stage -> `kit.retry()` -> `PlayScene` reads `selected`.

### Mermaid user journey
```mermaid
journey
  title Neon Rush: Storm Bosses, first session
  section Pick a stage
    Open title, Stage 1 selected, others padlocked: 4: Player
    Tap anywhere to start Stage 1: 5: Player
  section Fly and fight
    Dodge the Night Sky ramp, rush at 45 s: 4: Player
    Boss Stormling enters, bar full: 5: Player
    Survive phase 1, 2, 3 as the bar drains: 5: Player
  section Win or retry
    Hit a cloud in phase 3, see "5 s to beat Stormling": 3: Player
    Tap Play again, Stage 1 restarts free: 5: Player
    Beat the boss, STAGE CLEAR, Stage 2 unlocked: 5: Player
  section Go on
    Tap Next stage, Dusk Drift with swaying clouds: 5: Player
    Spend stars in the Shop, clear boss missions: 4: Player
  section Release
    Owner plays the build in both layouts: 5: Owner
    Owner clicks Submit on CrazyGames later: 5: Owner
```

### Exact file paths that will likely change
New workspace: `games/neon-rush-stages/**` (copied from `games/dodge-drop`: `index.html`, `package.json`, `vite.config.ts`, `public/`, `assets/`, `src/*`; NOT `store/`, `scripts/`, `node_modules`).
New pure modules in `games/neon-rush-stages/src/`: `stageClouds.ts`, `bossScript.ts`, `stages.ts`, `stageProgress.ts`, `stageBanners.ts`, `stageSave.ts`, `stageLook.ts`, `almostThere.ts` (+ colocated `*.test.ts`, `identity.test.ts`, `scheduleStage.test.ts`, `fairnessDrift.test.ts`), rendering `bossArt.ts`.
Modified in the new game: `waves.ts`, `fairness.ts`, `schedule.ts`, `runSetup.ts`, `progression.ts`, `missions.ts`, `settle.ts`, `runState.ts`, `strings.ts`, `PlayScene.ts`, `results.ts`, `titleExtras.ts`, `main.ts`, `playArt.ts`; deleted: `medals.ts`, `goalBar.ts` (+tests).
Shared (additive): `packages/game-kit/src/scoreFormat.ts`(+test), `defineGame.ts`, `scenes/GameOverScene.ts`, `index.ts`; `scripts/check-assets.ts`(+test), `e2e/fixtures/onboarding.ts`, `package.json` (`test:smoke`), new `e2e/neon-rush-stages.spec.ts`; docs `docs/specs/neon-rush-stages/*`, `docs/STATUS.md`.

Test command conventions (repo root `/Users/kyolai/Projects/Personal/game-factory`): single file `npx vitest run games/neon-rush-stages/src/<file>.test.ts`; typecheck `npm run typecheck`; all tests `npm test`; nightly strength `PROPERTY_SEEDS=300 npm test`; smoke `npm run test:smoke`; one e2e file `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`.

---

## Implementation Steps

### Phase 1: Scaffold + copy, green build and tests (the clone plays as one continuous run)

Goal of the phase: `games/neon-rush-stages` exists, is registered everywhere automatically, its tests/typecheck/build/smoke are green and it plays exactly like Neon Rush (one long run = "a single stage" with no end). Nothing about stages yet.

#### Task 1: Copy the dodge-drop modules into the new workspace
**Exception Type:** Generated code (mechanical copy of existing, already-tested files)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval): generated/copied code, no new behavior to test-drive. Its behavior is covered by the copied tests, which must pass in the new location.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/` (copy of `games/dodge-drop/` minus `game.json`, `store/`, `scripts/`, `node_modules/`, `dist/`)
- Modify: `games/neon-rush-stages/package.json` (name), `games/neon-rush-stages/index.html` (title)
- Modify (generated): `package-lock.json` (workspace link, by `npm install`)

**Implementation**
1. From the repo root:
```bash
cd /Users/kyolai/Projects/Personal/game-factory
mkdir -p games/neon-rush-stages
rsync -a --exclude node_modules --exclude dist --exclude store --exclude scripts --exclude game.json --exclude .DS_Store games/dodge-drop/ games/neon-rush-stages/
sed -i '' 's#@gf-game/dodge-drop#@gf-game/neon-rush-stages#' games/neon-rush-stages/package.json
sed -i '' 's#<title>Neon Rush</title>#<title>Neon Rush: Storm Bosses</title>#' games/neon-rush-stages/index.html
npm install
```
2. Why `game.json` is NOT copied yet: Task 2 creates it test-first (the manifest identity and the save namespace are the first behaviors of the new game). Until then `loadGames()` ignores the directory and `npm run typecheck` fails on `import manifest from '../game.json'` in `src/main.ts`; that is expected and fixed by Task 2.
3. Why `store/` and `scripts/` are not copied: the covers/videos are re-made for this game (Task 36); `scripts/render-*-music.ts` only regenerate music that is already shipped as mp3.
4. Keep every internal name as is (`dd-` texture keys, `RUN_STATE_KEY = 'dd:run'`, `window.__dd` hooks): the two games never run in one page, and the copied e2e helpers keep working (spec open question 13).

**Verification**
Run: `npx vitest run games/neon-rush-stages && git status --short games/dodge-drop`

Confirm:
- The copied unit suite passes in the new workspace (all test files that passed in dodge-drop pass here), because the copy is identical.
- `git status --short games/dodge-drop` prints nothing (dodge-drop untouched).
- `ls games/neon-rush-stages` shows `assets index.html package.json public src vite.config.ts` and no `game.json`, no `store`, no `node_modules` copy of dodge-drop's
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages package-lock.json && git commit -m "chore(neon-rush-stages): 🎉 copy the dodge-drop modules into a new workspace" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 2: Manifest identity and save namespace guard
**Goal:** Prove the new game has its own slug, its own save keys and best-score key, version 0.1.0 and a site-only target, and that its keys can never collide with dodge-drop's on the same origin.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/identity.test.ts`
- Create: `games/neon-rush-stages/game.json`

**RED - Write Failing Test**
```ts
// games/neon-rush-stages/src/identity.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SaveData } from '../../../packages/game-kit/src/save.ts';
import { bestKeyFor } from '../../../packages/game-kit/src/scoreFormat.ts';
import { validateManifest } from '../../../packages/game-kit/src/manifest.ts';

const manifest = JSON.parse(readFileSync(new URL('../game.json', import.meta.url), 'utf8')) as Record<string, unknown>;

function memoryStorage(): { store: Map<string, string>; get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> } {
  const store = new Map<string, string>();
  return { store, get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } };
}

describe('neon-rush-stages identity', () => {
  it('is a valid manifest with its own slug, version 0.1.0 and a site-only target', () => {
    expect(validateManifest(manifest).ok).toBe(true);
    expect(manifest.slug).toBe('neon-rush-stages');
    expect(manifest.version).toBe('0.1.0');
    expect(manifest.targets).toEqual(['site']);
    expect((manifest.title as { en: string }).en).toBe('Neon Rush: Storm Bosses');
  });
  it('does not declare a scoreFormat the lobby could misread (progress best is not shown on the lobby)', () => {
    expect(manifest.scoreFormat).toBeUndefined();
  });
  it('save keys live under <slug>: and never collide with dodge-drop in the same origin', async () => {
    const mem = memoryStorage();
    const mine = new SaveData(mem, 'neon-rush-stages');
    const theirs = new SaveData(mem, 'dodge-drop');
    await mine.setNumber('coins', 7);
    await theirs.setNumber('coins', 99);
    await mine.setJSON('stages', { v: 1 });
    expect([...mem.store.keys()].sort()).toEqual(['dodge-drop:coins', 'neon-rush-stages:coins', 'neon-rush-stages:stages']);
    expect(await mine.getNumber('coins', 0)).toBe(7);
    expect(await theirs.getNumber('coins', 0)).toBe(99);
  });
  it('the best-score keys differ per game and per format', () => {
    expect(bestKeyFor('neon-rush-stages', 'progress' as never)).not.toBe(bestKeyFor('dodge-drop', 'time'));
    expect(bestKeyFor('neon-rush-stages', 'points')).toBe('neon-rush-stages:best');
  });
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
- Failure message is expected: ENOENT ... game.json (the manifest does not exist yet; the other tests never run)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```json
// games/neon-rush-stages/game.json
{
  "slug": "neon-rush-stages",
  "version": "0.1.0",
  "title": { "en": "Neon Rush: Storm Bosses", "zh-TW": "霓虹極速：風暴首領" },
  "description": {
    "en": "Fly a chubby little plane through a neon night sky, clear three stages and beat a storm boss at the end of each. Drag to dodge, graze clouds to charge shields, spend stars in the Shop and unlock the next stage.",
    "zh-TW": "駕駛胖胖小飛機穿越霓虹夜空，闖過三個關卡，每關結尾打敗風暴首領。拖曳閃避、擦邊集氣得護盾，用星星在商店升級，解鎖下一關。"
  },
  "instructions": {
    "en": "Drag anywhere to move left and right (arrow keys or A / D work too; on phones you can turn on tilt). Survive the stage and then the boss: its bar drains while you stay alive. Slip close past clouds to charge the graze gauge: every 8 near misses give a shield. Collect stars to spend in the Shop. Space or Enter plays again.",
    "zh-TW": "在畫面任意處拖曳左右移動（也可用方向鍵或 A / D；手機可開啟陀螺儀）。撐過關卡再撐過首領：只要活著，首領的血條就會下降。貼近雷雲擦邊可以集氣，每 8 次擦邊得到一個護盾。收集星星到商店消費。按空白鍵或 Enter 再玩一次。"
  },
  "tags": ["arcade", "reflex"],
  "orientation": "any",
  "controls": ["mouse", "touch", "keyboard"],
  "cover": "cover.svg",
  "targets": ["site"],
  "releases": {}
}
```
Notes: `scoreFormat` is deliberately absent (the lobby would otherwise read the wrong best key, spec open question 10). `main.ts` still passes `scoreFormat: 'time'` to the kit until Task 19 switches it to `'progress'`. `targets` gains `crazygames` and `store.crazygames` only in the separate submission plan.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/identity.test.ts && npm run typecheck && npm run build:local`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` is clean again (main.ts finds `../game.json`) and `dist/local/neon-rush-stages/index.html` exists after the build.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Rename nothing; add a one-line comment above the test file's `memoryStorage` helper explaining it mirrors `PlatformStorage`.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages && npm run typecheck`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/game.json games/neon-rush-stages/src/identity.test.ts && git commit -m "feat(neon-rush-stages): ✨ manifest identity and slug-namespaced save keys" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 3: Check assets for every game that ships a manifest
**Goal:** Prove `check-assets` validates each game's shipped CC0 assets (not only dodge-drop), so the 1.9 MB copied art and audio stay documented.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `scripts/check-assets.ts` (add `assetTargets`, use it in the CLI)
- Test: `scripts/check-assets.test.ts`

**RED - Write Failing Test**
In `scripts/check-assets.test.ts`: change the import to `import { assetTargets, checkAssets } from './check-assets.ts';` and add, after the existing dodge-drop test:
```ts
  it('lists every game that ships an assets manifest and all of them are fully documented', () => {
    const targets = assetTargets('games');
    expect(targets.map((t) => t.slug)).toEqual(expect.arrayContaining(['dodge-drop', 'neon-rush-stages']));
    for (const t of targets) expect(checkAssets(t.assetsDir, t.manifestPath), t.slug).toEqual([]);
  });
  it('ignores games without an assets manifest', () => {
    expect(assetTargets('games').map((t) => t.slug)).not.toContain('chrono-rush');
  });
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run scripts/check-assets.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `assetTargets is not a function` (not exported yet)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `scripts/check-assets.ts` add (imports already include `existsSync`, `readdirSync`, `join`):
```ts
export interface AssetTarget { slug: string; assetsDir: string; manifestPath: string }

/** Every game directory that has `assets/manifest.json`. */
export function assetTargets(gamesDir = 'games'): AssetTarget[] {
  if (!existsSync(gamesDir)) return [];
  return readdirSync(gamesDir)
    .filter((slug) => existsSync(join(gamesDir, slug, 'assets', 'manifest.json')))
    .sort()
    .map((slug) => ({ slug, assetsDir: join(gamesDir, slug, 'public', 'assets'), manifestPath: join(gamesDir, slug, 'assets', 'manifest.json') }));
}
```
and replace the CLI block (the `if (process.argv[1] === ...)` at the end) with:
```ts
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = assetTargets().flatMap((t) => checkAssets(t.assetsDir, t.manifestPath).map((e) => `${t.slug}: ${e}`));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('assets ok');
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run scripts/check-assets.test.ts && npm run check:assets`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run check:assets` prints `assets ok` (both games' copied PNG/mp3 hashes match their manifests).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Keep the old dodge-drop-specific test (it still guards dodge-drop by name).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run scripts && npm run check:assets`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add scripts/check-assets.ts scripts/check-assets.test.ts && git commit -m "feat(scripts): ✨ check shipped assets for every game that has a manifest" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 4: Register the new e2e spec, generalize the onboarding fixture, and prove the clone is green
**Exception Type:** Configuration-only
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval): Configuration-only (script list, fixture parameter, boot smoke test whose behavior already exists in the copied game).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `package.json` (`test:smoke` script gets `e2e/neon-rush-stages.spec.ts`)
- Modify: `e2e/fixtures/onboarding.ts` (optional slug argument, default `dodge-drop`)
- Create: `e2e/neon-rush-stages.spec.ts` (boot test only; later tasks add to it)

**Implementation**
1. `e2e/fixtures/onboarding.ts`:
```ts
import type { Page } from '@playwright/test';

/** Marks the first-run tutorial as done so clean-run assertions are not covered by it. Key = platform prefix `gk:` + `<slug>:` + `onboarding`. */
export async function skipOnboarding(page: Page, slug = 'dodge-drop'): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem(`gk:${s}:onboarding`, JSON.stringify({ shown: 2, completed: true }));
  }, slug);
}
```
(existing callers pass no slug and are unchanged).
2. `package.json` `test:smoke`: append ` e2e/neon-rush-stages.spec.ts` after `e2e/dodge-drop-mobile.spec.ts`.
3. `e2e/neon-rush-stages.spec.ts` (shared helpers reused by every later e2e task):
```ts
import { expect, test, type Page } from '@playwright/test';
import { skipOnboarding } from './fixtures/onboarding.ts';

export const SLUG = 'neon-rush-stages';
type GkHooks = { state: string; activeScenes: string[]; endRound(score?: number): Promise<void> };
export type NW = { __gk?: GkHooks; __dd?: Record<string, any> };

export function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return errors;
}

/** Seeds `gk:neon-rush-stages:<key>` values once per tab; `god` makes hits harmless (test hook). */
export async function seed(page: Page, kv: Record<string, string>, god = false): Promise<void> {
  await page.addInitScript(([entries, g, slug]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [k, v] of Object.entries(entries as Record<string, string>)) localStorage.setItem(`gk:${slug}:${k}`, v);
    if (g) (window as unknown as NW).__dd = { god: true };
  }, [kv, god, SLUG] as const);
}
export const ls = (page: Page, key: string) => page.evaluate(([k, s]) => localStorage.getItem(`gk:${s}:${k}`), [key, SLUG] as const);

export async function openTitle(page: Page) {
  await page.goto(`/${SLUG}/?layout=portrait`);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKTitle'));
  const box = (await page.locator('canvas').boundingBox())!;
  return { box, at: (gx: number, gy: number) => ({ x: box.x + (gx / 720) * box.width, y: box.y + (gy / 1280) * box.height }) };
}

export async function startRun(page: Page) {
  const { box } = await openTitle(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
}

test('neon-rush-stages: boots to the title and starts a run without errors', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await startRun(page);
  await page.waitForFunction(() => ((window as unknown as NW).__dd?.stats?.().t ?? 0) > 0.5);
  expect(errors).toEqual([]);
});
```
(`e2e/smoke.spec.ts` already iterates every `games/*/game.json`, so the new game is smoke-tested automatically.)

**Verification**
Run: `npm run typecheck && npm test && npm run test:smoke`

Confirm:
- `npm run typecheck` 0 errors; `npm test` all green (copied suites pass in the new workspace; `PROPERTY_SEEDS` default 300 locally is fine, CI uses 100).
- `npm run test:smoke` green and its output lists `neon-rush-stages: boots, plays, reaches game over without errors` and `neon-rush-stages: boots to the title and starts a run without errors`.
- `git diff --stat games/dodge-drop` is empty and the dodge-drop e2e still pass (the fixture default is unchanged).
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add package.json e2e/fixtures/onboarding.ts e2e/neon-rush-stages.spec.ts && git commit -m "test(neon-rush-stages): ✅ smoke-register the new game and generalize the onboarding fixture" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

### Phase 2: Stage engine (pure logic, game behavior unchanged)

Goal of the phase: stage definitions, boss scripts, stage cloud types, the drift-aware fairness validator and the scheduler stage mode exist, are property-tested, and are not yet wired into the scene. The game still plays as the endless clone; all tests green.

#### Task 5: Stage cloud types (swaying clouds, thunder columns) as a pure transform
**Goal:** Prove stage clouds are deterministic, never add or remove spawns, never enlarge a hazard (a bolt is narrower than the cloud it replaces), and leave walls alone.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/waves.ts` (`Spawn` gets optional `drift`/`bolt`)
- Create: `games/neon-rush-stages/src/stageClouds.ts`
- Test: `games/neon-rush-stages/src/stageClouds.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { BOLT_H, BOLT_W, DRIFT_AMP, applyStageClouds, hashRoll } from './stageClouds.ts';
import type { Spawn } from './waves.ts';

const mk = (n: number, t0: number): Spawn[] =>
  Array.from({ length: n }, (_, i) => ({ at: t0 + i * 0.37, x: 200 + (i % 5) * 80, w: 100, h: 40, speedMul: 1 }));

describe('hashRoll', () => {
  it('is deterministic, in [0, 1) and well spread', () => {
    expect(hashRoll(12345, 1)).toBe(hashRoll(12345, 1));
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const r = hashRoll(i * 37, 1);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      sum += r;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });
});

describe('applyStageClouds', () => {
  it('does nothing with zero shares or on a wall', () => {
    const src = mk(100, 5);
    expect(applyStageClouds(src, false, { drift: 0, bolt: 0 })).toEqual(src);
    expect(applyStageClouds(src, true, { drift: 0.5, bolt: 0.5 })).toEqual(src);
  });
  it('never adds or removes spawns and keeps their times', () => {
    const src = mk(300, 60);
    const out = applyStageClouds(src, false, { drift: 0.25, bolt: 0.12 });
    expect(out).toHaveLength(src.length);
    expect(out.map((s) => s.at)).toEqual(src.map((s) => s.at));
  });
  it('drift share is bounded and every drift is within the fixed amplitude and phase range', () => {
    const out = applyStageClouds(mk(400, 60), false, { drift: 0.25, bolt: 0 });
    const d = out.filter((s) => s.drift);
    expect(d.length).toBeGreaterThan(60);
    expect(d.length).toBeLessThan(140);
    expect(out.some((s) => s.bolt)).toBe(false);
    for (const s of d) {
      expect(s.drift!.amp).toBe(DRIFT_AMP);
      expect(s.drift!.phase).toBeGreaterThanOrEqual(0);
      expect(s.drift!.phase).toBeLessThan(Math.PI * 2);
    }
  });
  it('bolts are narrow tall columns, never wider than the cloud they replace, and never drift', () => {
    const src = mk(400, 150);
    const out = applyStageClouds(src, false, { drift: 0.25, bolt: 0.12 });
    const bolts = out.filter((s) => s.bolt);
    expect(bolts.length).toBeGreaterThan(20);
    out.forEach((s, i) => { if (s.bolt) { expect(s.w).toBe(BOLT_W); expect(s.h).toBe(BOLT_H); expect(s.w).toBeLessThanOrEqual(src[i]!.w); expect(s.drift).toBeUndefined(); } });
  });
  it('does not mutate its input and is deterministic', () => {
    const src = mk(50, 70);
    const copy = JSON.parse(JSON.stringify(src));
    const a = applyStageClouds(src, false, { drift: 0.3, bolt: 0.1 });
    expect(src).toEqual(copy);
    expect(applyStageClouds(src, false, { drift: 0.3, bolt: 0.1 })).toEqual(a);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageClouds.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stageClouds.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
First, in `games/neon-rush-stages/src/waves.ts` replace the `Spawn` interface (line 4) with:
```ts
/** Sideways sway of a cloud while it falls: x = baseX + amp * sin(2 * PI * hz * age + phase). */
export interface Drift { amp: number; hz: number; phase: number }
export interface Spawn {
  at: number;
  x: number;
  w: number;
  h: number;
  speedMul: number;
  /** Stage cloud type: swaying cloud (the fairness validator widens its footprint by `amp`). */
  drift?: Drift;
  /** Stage cloud type: narrow tall thunder column. */
  bolt?: true;
}
```
Then create `stageClouds.ts`:
```ts
import type { Spawn } from './waves.ts';

export const DRIFT_AMP = 70;
export const DRIFT_HZ = 0.35;
export const BOLT_W = 56;
export const BOLT_H = 120;

/** Pure hash of integers to [0, 1): keeps stage clouds reproducible without touching the run's RNG stream. */
export function hashRoll(a: number, salt: number): number {
  let h = Math.imul((a | 0) ^ Math.imul(salt | 0, 0x9e3779b1), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export interface CloudShares { drift: number; bolt: number }

/**
 * Turns a share of the non-wall clouds of a stage into swaying clouds or thunder columns. Never adds or removes
 * a spawn, keeps `at`, and a bolt is always narrower than the cloud it replaces (never a bigger hazard).
 */
export function applyStageClouds(spawns: Spawn[], isWall: boolean, shares: CloudShares): Spawn[] {
  if (isWall || (shares.drift <= 0 && shares.bolt <= 0)) return spawns;
  return spawns.map((s) => {
    if (s.bolt || s.drift) return s;
    const key = Math.round(s.at * 1000) * 31 + Math.round(s.x);
    const r = hashRoll(key, 1);
    if (r < shares.bolt && s.w >= BOLT_W) return { ...s, w: BOLT_W, h: BOLT_H, bolt: true as const };
    if (r < shares.bolt + shares.drift) {
      return { ...s, drift: { amp: DRIFT_AMP, hz: DRIFT_HZ, phase: hashRoll(key, 2) * Math.PI * 2 } };
    }
    return s;
  });
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageClouds.test.ts games/neon-rush-stages/src/waves.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Keep `hashRoll` exported (Task 26 reuses it for lightning); no behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageClouds.test.ts games/neon-rush-stages/src/waves.test.ts games/neon-rush-stages/src/schedule.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/waves.ts games/neon-rush-stages/src/stageClouds.ts games/neon-rush-stages/src/stageClouds.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage cloud types as a pure deterministic transform" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 6: Fairness validator understands swaying clouds
**Goal:** Prove `firstDeadEnd` treats a swaying cloud's footprint as widened by its amplitude (conservative), so a lane that sway can close is reported as a dead end and the pruner can repair it.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/fairness.ts` (line 76, the `half` computation)
- Test: `games/neon-rush-stages/src/fairnessDrift.test.ts` (new file)

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { DRIFT_AMP } from './stageClouds.ts';
import type { Spawn } from './waves.ts';

const W = 720;
/** Two clouds leave one 137 px lane for the player centre; a drifting neighbour can sweep into it. */
const wallWithLane = (drift: boolean): Spawn[] => {
  const mk = (x: number, w: number): Spawn => ({
    at: 10, x, w, h: 40, speedMul: 1, ...(drift ? { drift: { amp: DRIFT_AMP, hz: 0.35, phase: 0 } } : {}),
  });
  return [mk(180, 360 - 20), mk(590, 140)];
};

describe('fairness validator with drifting clouds', () => {
  it('a lane that is open for still clouds can be closed by their sway (conservative envelope)', () => {
    const still = firstDeadEnd(wallWithLane(false), W, 8, 14);
    const swaying = firstDeadEnd(wallWithLane(true), W, 8, 14);
    expect(still).toBeNull();
    expect(swaying).not.toBeNull();
  });
  it('an unconverted spawn list behaves exactly as before', () => {
    expect(firstDeadEnd([{ at: 10, x: 360, w: 100, h: 40, speedMul: 1 }], W, 8, 14)).toBeNull();
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/fairnessDrift.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expected null not to be null` in the swaying case (the validator ignores `drift`), the unconverted case already passes
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `fairness.ts` change
```ts
    const half = (s.w * HIT_SCALE) / 2 + PLAYER_HITBOX_W / 2 + SAFETY;
```
to
```ts
    const half = (s.w * HIT_SCALE) / 2 + PLAYER_HITBOX_W / 2 + SAFETY + (s.drift?.amp ?? 0);
```
(Clamping a swaying cloud to the screen only shrinks its swept area, so the full amplitude over-covers: conservative and safe.)

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/fairnessDrift.test.ts games/neon-rush-stages/src/fairness.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Add one doc comment on the changed line explaining the conservative envelope.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/fairness.test.ts games/neon-rush-stages/src/fairnessDrift.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/fairness.ts games/neon-rush-stages/src/fairnessDrift.test.ts && git commit -m "feat(neon-rush-stages): ✨ fairness validator widens swaying clouds by their amplitude" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 7: Boss script: three phases per boss, authored patterns
**Goal:** Prove each boss has 3 phases with the intended lengths (30/36/45 s), phase lookup and pattern cycling work, and the boss-only patterns (pincer, fence) have the designed geometry with every lane at least 2.2 hit boxes wide.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/waves.ts` (export `Plan`)
- Create: `games/neon-rush-stages/src/bossScript.ts`
- Test: `games/neon-rush-stages/src/bossScript.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import {
  BOSSES, FENCE_DT, FENCE_ROWS, FENCE_STEP, FENCE_W, PINCER_DT, bossLength, patternFor, phaseIndexAt, planPattern,
} from './bossScript.ts';
import { PLAYER_HITBOX_W } from './waves.ts';
import { mulberry32 } from './rng.ts';

const W = 720;

describe('boss definitions', () => {
  it('every boss has exactly 3 phases with positive lengths and at least one pattern', () => {
    for (const b of Object.values(BOSSES)) {
      expect(b.phases).toHaveLength(3);
      for (const p of b.phases) {
        expect(p.len).toBeGreaterThan(0);
        expect(p.patterns.length).toBeGreaterThan(0);
        expect(p.rest).toBeLessThan(p.len / 2);
      }
    }
  });
  it('lengths: Stormling 30 s, Gloom Whale 36 s, Thunder Titan 45 s', () => {
    expect([BOSSES.stormling, BOSSES.gloomWhale, BOSSES.thunderTitan].map(bossLength)).toEqual([30, 36, 45]);
  });
  it('the first boss is the gentlest', () => {
    expect(BOSSES.stormling.speedMul).toBeLessThanOrEqual(BOSSES.gloomWhale.speedMul);
  });
  it('phase 1 of the first boss has no rest and no walls (it recombines the ramp: rain and stairs)', () => {
    const p = BOSSES.stormling.phases[0];
    expect(p.rest).toBe(0);
    expect(p.patterns.every((id) => id === 'rain' || id === 'stairs')).toBe(true);
  });
});

describe('phaseIndexAt / patternFor', () => {
  const b = BOSSES.stormling;
  it('maps boss time to the phase and stays on the last phase past the end', () => {
    expect([0, 9.99, 10, 19.99, 20, 29.99, 30, 99].map((t) => phaseIndexAt(b, t))).toEqual([0, 0, 1, 1, 2, 2, 2, 2]);
  });
  it('cycles the pattern list by step', () => {
    expect([0, 1, 2, 3].map((i) => patternFor(b, 0, i))).toEqual(['rain', 'stairs', 'rain', 'rain']);
  });
});

describe('planPattern', () => {
  it('pincer: two walls PINCER_DT apart, flagged wall, gap carried to the next pattern', () => {
    const p = planPattern('pincer', 100, mulberry32(5), W, undefined, 1);
    expect(p.wall).toBe(true);
    const times = [...new Set(p.spawns.map((s) => s.at))].sort((a, c) => a - c);
    expect(times).toEqual([0, PINCER_DT]);
    expect(p.gapX).toBeDefined();
    expect(p.duration).toBeCloseTo(PINCER_DT + 1.6, 9);
  });
  it('fence: FENCE_ROWS rows of narrow bolts, every lane stays at least 2.2 hit boxes wide', () => {
    const p = planPattern('fence', 100, mulberry32(1), W, undefined, 1);
    expect(p.wall).toBe(false);
    expect(p.spawns.every((s) => s.bolt === true && s.w === FENCE_W)).toBe(true);
    const rows = new Map<number, number[]>();
    for (const s of p.spawns) rows.set(s.at, [...(rows.get(s.at) ?? []), s.x].sort((a, c) => a - c));
    expect([...rows.keys()].sort((a, c) => a - c)).toEqual(Array.from({ length: FENCE_ROWS }, (_, i) => i * FENCE_DT));
    for (const xs of rows.values()) {
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]! - FENCE_W).toBeGreaterThanOrEqual(2.2 * PLAYER_HITBOX_W);
      expect(xs[0]! - FENCE_W / 2).toBeGreaterThan(0);
      expect(xs[xs.length - 1]! + FENCE_W / 2).toBeLessThan(W);
    }
    expect(FENCE_STEP - FENCE_W).toBeGreaterThanOrEqual(2.2 * PLAYER_HITBOX_W);
  });
  it('wall and the wave kinds delegate to the existing generators', () => {
    expect(planPattern('wall', 100, mulberry32(2), W, undefined, 1).wall).toBe(true);
    for (const id of ['rain', 'rainHeavy', 'stairs', 'zigzag'] as const) {
      const p = planPattern(id, 100, mulberry32(2), W, undefined, 1);
      expect(p.wall, id).toBe(false);
      expect(p.spawns.length, id).toBeGreaterThan(0);
    }
  });
  it('is deterministic for the same seed', () => {
    expect(planPattern('pincer', 100, mulberry32(9), W, 300, 1)).toEqual(planPattern('pincer', 100, mulberry32(9), W, 300, 1));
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
- Failure message is expected: Failed to resolve import ./bossScript.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `waves.ts` change `interface Plan {` to `export interface Plan {` (it is the shape every wave generator already returns). Then create `bossScript.ts`:
```ts
import { planWave, type Plan, type Spawn, type WaveKind } from './waves.ts';

/** Authored attack patterns. The five wave kinds are the existing generators; `pincer` and `fence` are boss-only. */
export type PatternId = WaveKind | 'pincer' | 'fence';
export type BossId = 'stormling' | 'gloomWhale' | 'thunderTitan';

export interface BossPhase {
  /** Phase length in seconds. */
  len: number;
  /** Calm seconds at the start of the phase (the phase banner and the new look show here). */
  rest: number;
  /** Patterns used in order, cycling, for the whole phase. */
  patterns: readonly PatternId[];
}
export interface BossDef {
  id: BossId;
  /** Multiplies every boss spawn's speedMul (first boss is gentler). */
  speedMul: number;
  phases: readonly [BossPhase, BossPhase, BossPhase];
}

export interface PatternPlan extends Plan { wall: boolean }

/** Seconds between the two walls of a pincer. */
export const PINCER_DT = 0.9;
export const FENCE_ROWS = 3;
export const FENCE_DT = 0.55;
export const FENCE_W = 48;
export const FENCE_H = 100;
export const FENCE_STEP = 160;

export function bossLength(b: BossDef): number {
  return b.phases.reduce((a, p) => a + p.len, 0);
}

/** Phase index (0..2) at boss time `bossT`; past the end it stays on the last phase. */
export function phaseIndexAt(b: BossDef, bossT: number): number {
  let end = 0;
  for (let i = 0; i < b.phases.length; i++) {
    end += b.phases[i]!.len;
    if (bossT < end) return i;
  }
  return b.phases.length - 1;
}

export function patternFor(b: BossDef, phase: number, step: number): PatternId {
  const list = b.phases[phase]!.patterns;
  return list[step % list.length]!;
}

/** Picket fence: rows of narrow thunder columns, every other row shifted by half a step, so every lane stays open. */
function fence(t0: number, width: number): PatternPlan {
  void t0;
  const spawns: Spawn[] = [];
  for (let r = 0; r < FENCE_ROWS; r++) {
    const off = r % 2 === 1 ? FENCE_STEP / 2 : 0;
    for (let x = FENCE_W / 2 + 4 + off; x <= width - FENCE_W / 2 - 4; x += FENCE_STEP) {
      spawns.push({ at: r * FENCE_DT, x, w: FENCE_W, h: FENCE_H, speedMul: 1, bolt: true });
    }
  }
  return { spawns, duration: (FENCE_ROWS - 1) * FENCE_DT + 0.6, wall: false };
}

export function planPattern(
  id: PatternId, t: number, rng: () => number, width: number, prevGapX: number | undefined, intervalMul: number,
): PatternPlan {
  switch (id) {
    case 'wall': return { ...planWave('wall', t, rng, width, prevGapX, intervalMul), wall: true };
    case 'pincer': {
      const a = planWave('wall', t, rng, width, prevGapX, intervalMul);
      const b = planWave('wall', t, rng, width, a.gapX, intervalMul);
      const spawns = [...a.spawns, ...b.spawns.map((s) => ({ ...s, at: s.at + PINCER_DT }))];
      return { spawns, duration: PINCER_DT + b.duration, gapX: b.gapX, wall: true };
    }
    case 'fence': return fence(t, width);
    default: return { ...planWave(id, t, rng, width, prevGapX, intervalMul), wall: false };
  }
}

export const BOSSES: Record<BossId, BossDef> = {
  stormling: {
    id: 'stormling', speedMul: 0.85,
    phases: [
      { len: 10, rest: 0, patterns: ['rain', 'stairs', 'rain'] },
      { len: 10, rest: 1.2, patterns: ['wall', 'zigzag', 'wall'] },
      { len: 10, rest: 1.2, patterns: ['pincer', 'rainHeavy', 'wall'] },
    ],
  },
  gloomWhale: {
    id: 'gloomWhale', speedMul: 0.9,
    phases: [
      { len: 12, rest: 0, patterns: ['rainHeavy', 'stairs'] },
      { len: 12, rest: 1.2, patterns: ['wall', 'pincer', 'zigzag'] },
      { len: 12, rest: 1.2, patterns: ['pincer', 'stairs', 'pincer', 'rainHeavy'] },
    ],
  },
  thunderTitan: {
    id: 'thunderTitan', speedMul: 0.85,
    phases: [
      { len: 15, rest: 0, patterns: ['fence', 'wall', 'fence'] },
      { len: 15, rest: 1.2, patterns: ['pincer', 'fence', 'wall'] },
      { len: 15, rest: 1.2, patterns: ['pincer', 'fence', 'pincer', 'rainHeavy'] },
    ],
  },
};
```
Design notes (keep as comments if useful): `wall` / `pincer` are the only patterns flagged `wall: true` (the pruner never drops them, so they are authored so a lane always exists: gaps move at most 360 px between rows that are at least 0.9 s apart); `fence` columns are prunable; every boss speedMul is below 1 so a boss is a touch gentler than the ramp speed it follows.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/waves.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; keep `PatternPlan extends Plan` so Task 9 can pass a boss plan through unchanged.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/bossScript.test.ts games/neon-rush-stages/src/waves.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/waves.ts games/neon-rush-stages/src/bossScript.ts games/neon-rush-stages/src/bossScript.test.ts && git commit -m "feat(neon-rush-stages): ✨ boss scripts with authored pincer and fence patterns" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 8: Stage table and phase lookup
**Goal:** Prove there are 3 stages about 1.5 minutes long with rising clocks, `phaseAt` reports ramp / boss phase / clear, and every rush, Overdrive and surge falls where the design wants it (none inside the stage 1-2 bosses, two authored surges in the stage 3 boss, no warning overlapping a banner).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stages.ts`
- Test: `games/neon-rush-stages/src/stages.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { bossLength } from './bossScript.ts';
import { WARN_LEAD } from './countdown.ts';
import { STAGES, bossStartClock, eventsBetween, phaseAt, stageByNumber, stageEndClock, stageFraction, stageLength } from './stages.ts';

describe('stage table', () => {
  it('has 3 stages numbered 1..3 with rising start clocks', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(STAGES.map((s) => s.clockStart)).toEqual([0, 76, 150]);
  });
  it('every stage is about 1.5 minutes: ramp 55-60 s plus a 30-45 s boss', () => {
    for (const s of STAGES) {
      expect(s.rampLen).toBeGreaterThanOrEqual(55);
      expect(s.rampLen).toBeLessThanOrEqual(60);
      expect(bossLength(s.boss)).toBeGreaterThanOrEqual(30);
      expect(bossLength(s.boss)).toBeLessThanOrEqual(45);
      expect(stageLength(s)).toBeGreaterThanOrEqual(85);
      expect(stageLength(s)).toBeLessThanOrEqual(105);
    }
  });
  it('bosses grow: the last boss is the longest', () => {
    const lens = STAGES.map((s) => bossLength(s.boss));
    expect(lens[2]).toBeGreaterThanOrEqual(Math.max(...lens));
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

describe('phaseAt', () => {
  const s1 = STAGES[0]!;
  it('ramp, then boss with its phase index, then clear', () => {
    expect(phaseAt(s1, 0)).toMatchObject({ kind: 'ramp', toBoss: 55, frac: 0 });
    expect(phaseAt(s1, 27.5)).toMatchObject({ kind: 'ramp', frac: 0.5 });
    expect(phaseAt(s1, 55)).toMatchObject({ kind: 'boss', bossT: 0, phase: 0, remaining: 30 });
    expect(phaseAt(s1, 66)).toMatchObject({ kind: 'boss', phase: 1 });
    expect(phaseAt(s1, 80)).toMatchObject({ kind: 'boss', phase: 2 });
    expect(phaseAt(s1, 85)).toEqual({ kind: 'clear' });
  });
  it('uses the stage-local clock for later stages', () => {
    const s2 = STAGES[1]!;
    expect(phaseAt(s2, 76)).toMatchObject({ kind: 'ramp', local: 0 });
    expect(phaseAt(s2, bossStartClock(s2))).toMatchObject({ kind: 'boss', bossT: 0 });
    expect(phaseAt(s2, stageEndClock(s2))).toEqual({ kind: 'clear' });
  });
  it('stageFraction runs 0..1 over the whole stage and clamps', () => {
    expect(stageFraction(s1, 0)).toBe(0);
    expect(stageFraction(s1, 42.5)).toBeCloseTo(0.5, 9);
    expect(stageFraction(s1, 500)).toBe(1);
    expect(stageFraction(s1, -5)).toBe(0);
  });
});

describe('speed events line up with the stage design', () => {
  const near = (a: number, b: number, lead = WARN_LEAD): boolean => a >= b - lead;
  it('eventsBetween lists rush, Overdrive and surge starts', () => {
    expect(eventsBetween(0, 200)).toEqual([
      { kind: 'rush', at: 45 }, { kind: 'rush', at: 90 }, { kind: 'overdrive', at: 120 }, { kind: 'surge', at: 180 },
    ]);
    expect(eventsBetween(45, 46)).toEqual([{ kind: 'rush', at: 45 }]);
  });
  it('no countdown warning reaches into a boss of stage 1 or 2 (their bosses are quiet)', () => {
    for (const s of [STAGES[0]!, STAGES[1]!]) {
      const hits = eventsBetween(0, 400).filter((e) => e.at + 4 > bossStartClock(s) && near(stageEndClock(s), e.at));
      expect(hits, `stage ${s.n}`).toEqual([]);
    }
  });
  it('stage 3 boss deliberately holds two surges (authored beats at 210 and 240)', () => {
    const s3 = STAGES[2]!;
    expect(eventsBetween(bossStartClock(s3), stageEndClock(s3)).map((e) => e.at)).toEqual([210, 240]);
  });
  it('the ramps hold the intended events', () => {
    const [s1, s2, s3] = STAGES as [typeof STAGES[0], typeof STAGES[0], typeof STAGES[0]];
    expect(eventsBetween(s1.clockStart, bossStartClock(s1)).map((e) => e.at)).toEqual([45]);
    expect(eventsBetween(s2.clockStart, bossStartClock(s2)).map((e) => e.at)).toEqual([90, 120]);
    expect(eventsBetween(s3.clockStart, bossStartClock(s3)).map((e) => e.at)).toEqual([180]);
  });
  it('the 3-2-1 warning of a boss-start event never overlaps the 2 s boss banner window', () => {
    for (const s of STAGES) {
      for (const e of eventsBetween(bossStartClock(s), stageEndClock(s))) {
        expect(e.at - WARN_LEAD).toBeGreaterThanOrEqual(bossStartClock(s) + 2);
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
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stages.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { OVERDRIVE_T, SURGE_T } from './difficulty.ts';
import { rushStartAt } from './progression.ts';
import { BOSSES, bossLength, phaseIndexAt, type BossDef } from './bossScript.ts';

export type StageLook = 'night' | 'dusk' | 'storm';

export interface StageDef {
  /** 1-based stage number (also the save key). */
  n: number;
  /** Difficulty clock (seconds) the stage starts at. All speeds, wave kinds and rushes read this clock. */
  clockStart: number;
  /** Ramp length before the boss, seconds. */
  rampLen: number;
  boss: BossDef;
  look: StageLook;
  /** Share (0..1) of ramp and boss clouds turned into swaying clouds / thunder columns. */
  clouds: { drift: number; bolt: number };
  /** Star coins for the first clear / every later clear. */
  firstClearCoins: number;
  replayCoins: number;
}

export const STAGES: readonly StageDef[] = [
  { n: 1, clockStart: 0, rampLen: 55, boss: BOSSES.stormling, look: 'night', clouds: { drift: 0, bolt: 0 }, firstClearCoins: 30, replayCoins: 8 },
  { n: 2, clockStart: 76, rampLen: 60, boss: BOSSES.gloomWhale, look: 'dusk', clouds: { drift: 0.25, bolt: 0 }, firstClearCoins: 60, replayCoins: 12 },
  { n: 3, clockStart: 150, rampLen: 55, boss: BOSSES.thunderTitan, look: 'storm', clouds: { drift: 0.25, bolt: 0.12 }, firstClearCoins: 100, replayCoins: 16 },
];

export const bossStartClock = (s: StageDef): number => s.clockStart + s.rampLen;
export const stageEndClock = (s: StageDef): number => bossStartClock(s) + bossLength(s.boss);
export const stageLength = (s: StageDef): number => s.rampLen + bossLength(s.boss);

export function stageByNumber(n: number): StageDef {
  return STAGES.find((s) => s.n === n) ?? STAGES[0]!;
}

export type StagePhase =
  | { kind: 'ramp'; local: number; toBoss: number; frac: number }
  | { kind: 'boss'; bossT: number; phase: number; bossFrac: number; remaining: number }
  | { kind: 'clear' };

/** Where the run is at difficulty clock `clock`. */
export function phaseAt(s: StageDef, clock: number): StagePhase {
  const local = Math.max(0, clock - s.clockStart);
  if (local < s.rampLen) return { kind: 'ramp', local, toBoss: s.rampLen - local, frac: local / s.rampLen };
  const len = bossLength(s.boss);
  const bossT = local - s.rampLen;
  if (bossT >= len) return { kind: 'clear' };
  return { kind: 'boss', bossT, phase: phaseIndexAt(s.boss, bossT), bossFrac: bossT / len, remaining: len - bossT };
}

/** Fraction (0..1) of the whole stage done at `clock`. */
export function stageFraction(s: StageDef, clock: number): number {
  return Math.min(1, Math.max(0, (clock - s.clockStart) / stageLength(s)));
}

export interface SpeedEvent { kind: 'rush' | 'overdrive' | 'surge'; at: number }

/** Every rush, Overdrive and surge start in [from, to). Uses the same constants the run clock uses. */
export function eventsBetween(from: number, to: number): SpeedEvent[] {
  const out: SpeedEvent[] = [];
  for (let i = 0; rushStartAt(i) < to; i++) {
    const at = rushStartAt(i);
    if (at >= from) out.push({ kind: at >= SURGE_T ? 'surge' : 'rush', at });
  }
  if (OVERDRIVE_T >= from && OVERDRIVE_T < to) out.push({ kind: 'overdrive', at: OVERDRIVE_T });
  return out.sort((a, b) => a.at - b.at);
}
```
Stage 4/5 later = one more `StageDef` row + one more `BossDef` (data only). Because surges repeat every 30 s from clock 180, `eventsBetween` plus the guard tests above are the check that a new row places its boss sensibly.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Nothing to extract; confirm no import cycle (`stages.ts` -> `bossScript.ts` -> `waves.ts`; `schedule.ts` will import `stages.ts`).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/bossScript.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stages.ts games/neon-rush-stages/src/stages.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage table with phaseAt and speed-event guard tests" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 9: Scheduler stage mode: ramp, boss script, stop
**Goal:** Prove that in stage mode the scheduler plans the ramp until the boss, the boss script until the stage end, then nothing; that every seed 1..N keeps a way through for every stage (also with the assist); that authored boss patterns need almost no pruning; and that output is deterministic and incremental.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/schedule.ts`
- Test: `games/neon-rush-stages/src/scheduleStage.test.ts` (new file)

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { firstDeadEnd } from './fairness.ts';
import { mulberry32 } from './rng.ts';
import { SpawnScheduler } from './schedule.ts';
import { STAGES, bossStartClock, stageEndClock, type StageDef } from './stages.ts';

const W = 720;
// CI runs PROPERTY_SEEDS=100; the nightly workflow runs 300.
const N = Number(process.env.PROPERTY_SEEDS ?? 300);
const SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const plan = (st: StageDef, seed: number, validate = true, extra = {}) =>
  new SpawnScheduler(mulberry32(seed), W, validate, { startT: st.clockStart, stage: st, ...extra }).planUntil(stageEndClock(st) + 1);

describe('stage scheduling', () => {
  it('plans nothing at or after the stage end, and the boss only after the ramp', () => {
    for (const st of STAGES) {
      const all = plan(st, 3);
      expect(all.length).toBeGreaterThan(50);
      expect(Math.max(...all.map((s) => s.at))).toBeLessThan(stageEndClock(st));
    }
  });
  it('the ramp ends exactly at the boss: ramp rows stop before it, boss rows start at it', () => {
    const st = STAGES[0]!;
    const all = plan(st, 4);
    const boss = all.filter((s) => s.at >= bossStartClock(st));
    expect(boss.length).toBeGreaterThan(20);
    expect(Math.min(...boss.map((s) => s.at))).toBeLessThan(bossStartClock(st) + 1);
  });
  it('boss spawns carry the boss speed multiplier, ramp spawns do not', () => {
    const st = STAGES[0]!;
    const all = plan(st, 6);
    const boss = all.filter((s) => s.at >= bossStartClock(st));
    expect(boss.every((s) => s.speedMul <= st.boss.speedMul + 1e-9)).toBe(true);
    expect(all.filter((s) => s.at < bossStartClock(st) && s.at > 12).some((s) => s.speedMul > st.boss.speedMul)).toBe(true);
  });
  it('is incremental: planning in steps yields the same spawns as one call', () => {
    const st = STAGES[1]!;
    const a = new SpawnScheduler(mulberry32(8), W, true, { startT: st.clockStart, stage: st });
    const b = new SpawnScheduler(mulberry32(8), W, true, { startT: st.clockStart, stage: st });
    const stepped = [];
    for (let t = st.clockStart + 2.5; t <= stageEndClock(st) + 1; t += 0.5) stepped.push(...a.planUntil(t));
    stepped.push(...a.planUntil(stageEndClock(st) + 1));
    expect(stepped).toEqual(b.planUntil(stageEndClock(st) + 1));
  });
  it('is deterministic per seed, including stage cloud types', () => {
    const st = STAGES[2]!;
    expect(plan(st, 11)).toEqual(plan(st, 11));
  });
  it('stage 2 plans swaying clouds, stage 3 also thunder columns, stage 1 neither', () => {
    expect(plan(STAGES[0]!, 5).some((s) => s.drift || s.bolt)).toBe(false);
    expect(plan(STAGES[1]!, 5).some((s) => s.drift)).toBe(true);
    expect(plan(STAGES[2]!, 5).some((s) => s.bolt)).toBe(true);
  });
  it('the boss script barely needs the fairness pruner (authored patterns are fair): < 5 % of boss spawns removed', () => {
    for (const st of STAGES) {
      let kept = 0;
      let raw = 0;
      for (const seed of SEEDS.slice(0, 40)) {
        kept += plan(st, seed).filter((s) => s.at >= bossStartClock(st)).length;
        raw += plan(st, seed, false).filter((s) => s.at >= bossStartClock(st)).length;
      }
      expect((raw - kept) / raw, `stage ${st.n}`).toBeLessThan(0.05);
    }
  });
  for (const st of STAGES) {
    it(`a way through always remains in stage ${st.n}, ramp and boss, for every seed`, async () => {
      const bad: number[] = [];
      for (const seed of SEEDS) {
        const all = plan(st, seed);
        if (firstDeadEnd(all, W, st.clockStart, stageEndClock(st) + 1) !== null) bad.push(seed);
        if (seed % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      expect(bad).toEqual([]);
    }, 300_000);
    it(`stage ${st.n} stays survivable with the assist (0.85 speed, 1.25 interval)`, () => {
      const opts = { speedMul: 0.85, intervalMul: 1.25 };
      for (const seed of SEEDS.slice(0, 30)) {
        const all = plan(st, seed, true, opts);
        expect(firstDeadEnd(all, W, st.clockStart, stageEndClock(st) + 1, { speedMul: 0.85 })).toBeNull();
      }
    });
  }
  it('the property is meaningful: unvalidated planning is unsurvivable on some seeds', () => {
    const st = STAGES[2]!;
    const bad = SEEDS.slice(0, 60).filter((s) => firstDeadEnd(plan(st, s, false), W, st.clockStart, stageEndClock(st) + 1) !== null);
    expect(bad.length).toBeGreaterThan(0);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/scheduleStage.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: 3 tests fail: `expected 85.9... to be less than 85` (stage option ignored, endless planning), the boss speed-multiplier test, and `expected false to be true` for swaying clouds in stage 2. The other 11 pass against the endless scheduler: they are property/regression guards that must STILL pass afterwards
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
// top of schedule.ts: replace the waves import line and add three imports
import { patternFor, phaseIndexAt, planPattern } from './bossScript.ts';
import { applyStageClouds } from './stageClouds.ts';
import { bossStartClock, stageEndClock, type StageDef } from './stages.ts';
import { planWave, SPAWN_Y, waveKindAt, type Plan, type WaveKind } from './waves.ts';

// DifficultyOptions gets one optional field
  /** Stage mode: waves stop at the boss, the boss script runs, then nothing more is planned. */
  stage?: StageDef;

// class SpawnScheduler gets two private fields (after `buffer`)
  private bossPhase = -1;
  private bossStep = 0;

// planUntil(): the emitted copy must carry the stage cloud fields
      if (e.at < untilT) {
        out.push({
          at: e.at, x: e.x, w: e.w, h: e.h, speedMul: e.speedMul,
          ...(e.drift ? { drift: e.drift } : {}), ...(e.bolt ? { bolt: true as const } : {}),
        });
      }
```
Then replace the whole `planOne()` method with:
```ts
  private planOne(): void {
    const stage = this.opts.stage;
    let plan: Plan;
    let isWall: boolean;
    let limit = Infinity;
    if (stage && this.planEnd >= stageEndClock(stage)) {
      this.planEnd = Infinity; // stage over: nothing more is planned
      return;
    }
    if (stage && this.planEnd >= bossStartClock(stage)) {
      const bossT = this.planEnd - bossStartClock(stage);
      const pi = phaseIndexAt(stage.boss, bossT);
      if (pi !== this.bossPhase) {
        this.bossPhase = pi;
        this.bossStep = 0;
        const rest = stage.boss.phases[pi]!.rest;
        if (rest > 0) {
          this.planEnd += rest;
          return;
        }
      }
      const id = patternFor(stage.boss, pi, this.bossStep++);
      const bp = planPattern(id, this.planEnd, this.rng, this.width, this.gapX, this.opts.intervalMul ?? 1);
      plan = { ...bp, spawns: bp.spawns.map((sp) => ({ ...sp, speedMul: sp.speedMul * stage.boss.speedMul })) };
      isWall = bp.wall;
      limit = stageEndClock(stage);
    } else {
      let kind: WaveKind = this.fillerNext ? 'rain' : waveKindAt(this.planEnd);
      if (this.fillerNext) this.fillerNext = false;
      else if (kind !== 'rain' && kind !== 'rainHeavy') this.fillerNext = true;
      plan = planWave(kind, this.planEnd, this.rng, this.width, this.gapX, this.opts.intervalMul ?? 1);
      isWall = kind === 'wall';
      if (stage) limit = bossStartClock(stage);
    }
    if (plan.gapX !== undefined) this.gapX = plan.gapX;
    const start = this.planEnd;
    const abs = plan.spawns.map((sp) => ({ ...sp, at: start + sp.at })).filter((sp) => sp.at < limit);
    const shaped = stage ? applyStageClouds(abs, isWall, stage.clouds) : abs;
    const fresh: Entry[] = shaped.map((sp) => ({ ...sp, wall: isWall }));
    this.planEnd = Math.min(start + plan.duration, limit);
    this.buffer.push(...fresh);
    if (this.validate && fresh.length > 0) this.prune(fresh);
  }
```
Why it is safe: the ramp keeps using the same `planWave` / `waveKindAt` clock logic (so it is exactly the endless game's difficulty for that clock window); boss waves are validated by the same `prune`; `rest` seconds advance `planEnd` with no spawns; walls/pincers are never dropped; stage clouds are applied before the prune so the validator sees the real swaying footprint; `planEnd = Infinity` makes `planUntil` stop.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/schedule.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- All 14 new tests pass at `PROPERTY_SEEDS=100` (about 15 s); the existing endless `schedule.test.ts` (12 tests) still passes unchanged (opt-in `stage`).
- In the authoring session the measured pruner removal was 10/5100 (stage 1), 112/8808 (stage 2) and 73/12603 (stage 3) boss spawns, so the 5 % bound has headroom.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Extract the boss branch of `planOne` into a private `planBoss(stage)` returning `{ plan, isWall, limit }` if it reads better; no behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/scheduleStage.test.ts games/neon-rush-stages/src/schedule.test.ts games/neon-rush-stages/src/fairness.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/schedule.ts games/neon-rush-stages/src/scheduleStage.test.ts && git commit -m "feat(neon-rush-stages): ✨ scheduler stage mode with ramp, boss script and per-seed survivability" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 10: Stage progress bar state, the progress score and the results texts
**Goal:** Prove the bar fills during the ramp, drains with two phase notches during the boss, and that a clear of stage n scores exactly n*100 while a death scores 1..99 inside the stage (so best = furthest progress).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stageProgress.ts`
- Test: `games/neon-rush-stages/src/stageProgress.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { barState, decodeProgress, progressScore, progressText, stageResultsText } from './stageProgress.ts';
import { STAGES, bossStartClock } from './stages.ts';

const s1 = STAGES[0]!;
const s2 = STAGES[1]!;

describe('barState', () => {
  it('ramp: fills toward the boss and counts the seconds left', () => {
    expect(barState(s1, 0)).toEqual({ mode: 'ramp', frac: 0, seconds: 55, phase: -1, ticks: [] });
    expect(barState(s1, 27.5)).toMatchObject({ mode: 'ramp', frac: 0.5, seconds: 28 });
  });
  it('boss: starts full, drains while you survive, shows the phase and two notches', () => {
    const b0 = barState(s1, bossStartClock(s1));
    expect(b0).toMatchObject({ mode: 'boss', frac: 1, seconds: 30, phase: 0 });
    expect(b0.ticks).toHaveLength(2);
    expect(b0.ticks[0]).toBeCloseTo(2 / 3, 9);
    expect(b0.ticks[1]).toBeCloseTo(1 / 3, 9);
    expect(barState(s1, bossStartClock(s1) + 15)).toMatchObject({ frac: 0.5, seconds: 15, phase: 1 });
    expect(barState(s1, bossStartClock(s1) + 29.5)).toMatchObject({ phase: 2, seconds: 1 });
  });
  it('clear: empty bar', () => {
    expect(barState(s1, 85)).toMatchObject({ mode: 'clear', frac: 0, seconds: 0 });
  });
  it('uses stage-local time for later stages', () => {
    expect(barState(s2, s2.clockStart)).toMatchObject({ mode: 'ramp', frac: 0, seconds: 60 });
  });
});

describe('progress score', () => {
  it('a clear of stage n is exactly n * 100', () => {
    expect(progressScore(s1, 'clear', 85)).toBe(100);
    expect(progressScore(s2, 'clear', 172)).toBe(200);
  });
  it('a death is (n-1)*100 + percent into the stage, clamped to 1..99', () => {
    expect(progressScore(s1, 'fail', 0)).toBe(1);
    expect(progressScore(s1, 'fail', 42.5)).toBe(50);
    expect(progressScore(s1, 'fail', 84.9)).toBe(99);
    expect(progressScore(s2, 'fail', s2.clockStart + 48)).toBe(100 + 50);
  });
  it('later stages always outscore earlier ones, and a clear outscores a death in the same stage', () => {
    expect(progressScore(s2, 'fail', s2.clockStart)).toBeGreaterThan(progressScore(s1, 'clear', 85) - 1);
    expect(progressScore(s1, 'clear', 85)).toBeGreaterThan(progressScore(s1, 'fail', 84.9));
  });
  it('decodes both shapes and survives garbage', () => {
    expect(decodeProgress(100)).toEqual({ stage: 1, pct: 100, cleared: true });
    expect(decodeProgress(150)).toEqual({ stage: 2, pct: 50, cleared: false });
    expect(decodeProgress(7)).toEqual({ stage: 1, pct: 7, cleared: false });
    expect(decodeProgress(Number.NaN)).toEqual({ stage: 1, pct: 0, cleared: false });
    expect(decodeProgress(-3)).toEqual({ stage: 1, pct: 0, cleared: false });
  });
  it('formats through i18n templates', () => {
    const t = (k: string): string => ({ progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%' } as Record<string, string>)[k] ?? k;
    expect(progressText(t, 200)).toBe('Stage 2 cleared');
    expect(progressText(t, 163)).toBe('Stage 2 - 63%');
  });
});

describe('stageResultsText', () => {
  const t = (k: string): string => ({
    progressCleared: 'Stage {n} cleared', progressAt: 'Stage {n} - {p}%', resultTitleClear: 'Stage clear!',
    progressLabel: 'Progress', progressBest: 'Best',
  } as Record<string, string>)[k] ?? k;
  it('a clear gets its own title; a death keeps the kit default title', () => {
    expect(stageResultsText(t, 100, 100)).toEqual({ title: 'Stage clear!', scoreLabel: 'Progress', score: 'Stage 1 cleared', best: 'Best: Stage 1 cleared' });
    const died = stageResultsText(t, 163, 250);
    expect(died.title).toBeUndefined();
    expect(died).toMatchObject({ score: 'Stage 2 - 63%', best: 'Best: Stage 3 - 50%' });
  });
  it('shows a dash when there is no best yet', () => {
    expect(stageResultsText(t, 7, 0).best).toBe('Best: -');
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageProgress.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stageProgress.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { bossLength } from './bossScript.ts';
import { phaseAt, stageFraction, type StageDef } from './stages.ts';

export interface BarState {
  /** ramp: fills up to the boss. boss: drains like a boss health bar while you survive. clear: empty. */
  mode: 'ramp' | 'boss' | 'clear';
  /** 0..1 fill of the bar. */
  frac: number;
  /** Whole seconds left: to the boss (ramp) or to the win (boss). */
  seconds: number;
  /** Boss phase 0..2 (-1 during the ramp). */
  phase: number;
  /** Boss phase boundaries as fractions of the full bar (drawn as notches). Empty during the ramp. */
  ticks: number[];
}

export function barState(s: StageDef, clock: number): BarState {
  const p = phaseAt(s, clock);
  if (p.kind === 'ramp') return { mode: 'ramp', frac: p.frac, seconds: Math.ceil(p.toBoss), phase: -1, ticks: [] };
  if (p.kind === 'clear') return { mode: 'clear', frac: 0, seconds: 0, phase: 2, ticks: [] };
  const total = bossLength(s.boss);
  const [, b, c] = s.boss.phases.map((x) => x.len) as [number, number, number];
  return { mode: 'boss', frac: 1 - p.bossFrac, seconds: Math.ceil(p.remaining), phase: p.phase, ticks: [(b + c) / total, c / total] };
}

/**
 * Score handed to the kit. Progress through the campaign: (stages cleared) * 100 + percent into the current stage.
 * A clear of stage n is exactly n * 100; a death is clamped to 1..99 so it can never be mistaken for a clear.
 */
export function progressScore(s: StageDef, outcome: 'clear' | 'fail', clock: number): number {
  if (outcome === 'clear') return s.n * 100;
  const pct = Math.floor(stageFraction(s, clock) * 100);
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

export interface StageResultsText { title?: string; scoreLabel: string; score: string; best: string }

/** Texts the kit's results overlay uses instead of "Game Over / Time / Best time" (kit `resultsText` hook, Task 19). */
export function stageResultsText(t: (key: string) => string, score: number, best: number): StageResultsText {
  const cleared = decodeProgress(score).cleared;
  return {
    ...(cleared ? { title: t('resultTitleClear') } : {}),
    scoreLabel: t('progressLabel'),
    score: progressText(t, score),
    best: `${t('progressBest')}: ${best > 0 ? progressText(t, best) : '-'}`,
  };
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageProgress.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Keep `progressText` free of Phaser so Task 19 can call it from the kit `resultsText` hook.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stageProgress.ts games/neon-rush-stages/src/stageProgress.test.ts && git commit -m "feat(neon-rush-stages): ✨ boss bar state and progress score encoding" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 11: Stage banners and boss music mode
**Goal:** Prove which centre banner (stage, boss, phase 2/3, clear) is due at any clock, that no banner window overlaps a rush / Overdrive / surge warning in any stage, and that the boss plays the Rush loop (no new audio).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stageBanners.ts`
- Test: `games/neon-rush-stages/src/stageBanners.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { WARN_LEAD } from './countdown.ts';
import { eventsBetween, STAGES, bossStartClock, stageEndClock } from './stages.ts';
import { bannerAt, musicModeFor } from './stageBanners.ts';

describe('bannerAt', () => {
  const s1 = STAGES[0]!;
  it('stage banner at the start, boss banner when the boss enters, phase banners at the phase changes', () => {
    expect(bannerAt(s1, 0)).toEqual({ kind: 'stage' });
    expect(bannerAt(s1, 1.99)).toEqual({ kind: 'stage' });
    expect(bannerAt(s1, 2)).toBeNull();
    expect(bannerAt(s1, 55)).toEqual({ kind: 'boss' });
    expect(bannerAt(s1, 58)).toBeNull();
    expect(bannerAt(s1, 65)).toEqual({ kind: 'phase', phase: 1 });
    expect(bannerAt(s1, 75.5)).toEqual({ kind: 'phase', phase: 2 });
    expect(bannerAt(s1, 85)).toEqual({ kind: 'clear' });
    expect(bannerAt(s1, 87)).toBeNull();
  });
  it('no banner window overlaps a rush / Overdrive / surge warning in any stage', () => {
    for (const s of STAGES) {
      const events = eventsBetween(s.clockStart, stageEndClock(s) + 10);
      for (let t = s.clockStart; t < stageEndClock(s) + 2.5; t += 0.05) {
        if (bannerAt(s, t) === null) continue;
        for (const e of events) {
          const warning = t >= e.at - WARN_LEAD && t < e.at + 0.8;
          expect(warning, `stage ${s.n} banner at ${t.toFixed(2)} vs ${e.kind} ${e.at}`).toBe(false);
        }
      }
    }
  });
  it('the boss banner starts exactly when the boss does', () => {
    for (const s of STAGES) expect(bannerAt(s, bossStartClock(s))).toEqual({ kind: 'boss' });
  });
});

describe('musicModeFor', () => {
  it('Chomp beats everything; Overdrive from 120 s; the boss plays the Rush loop before that', () => {
    expect(musicModeFor({ chomping: true, clock: 10, inBoss: true })).toBe('chomp');
    expect(musicModeFor({ chomping: false, clock: 130, inBoss: true })).toBe('overdrive');
    expect(musicModeFor({ chomping: false, clock: 60, inBoss: true })).toBe('rush');
    expect(musicModeFor({ chomping: false, clock: 46, inBoss: false })).toBe('rush');
    expect(musicModeFor({ chomping: false, clock: 20, inBoss: false })).toBe('normal');
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stageBanners.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { bossStartClock, stageEndClock, type StageDef } from './stages.ts';
import { OVERDRIVE_T, isSurge } from './difficulty.ts';
import { isRush } from './waves.ts';
import type { MusicMode } from '@gf/game-kit';

export const STAGE_BANNER_SECONDS = 2;
export const BOSS_BANNER_SECONDS = 2;
export const PHASE_BANNER_SECONDS = 1.2;
export const CLEAR_BANNER_SECONDS = 2;

export type StageBanner = { kind: 'stage' } | { kind: 'boss' } | { kind: 'phase'; phase: 1 | 2 } | { kind: 'clear' };

/** Which big centre banner (if any) is due at `clock`. Windows are disjoint and never overlap a rush warning (tested). */
export function bannerAt(s: StageDef, clock: number): StageBanner | null {
  const local = clock - s.clockStart;
  if (local >= 0 && local < STAGE_BANNER_SECONDS) return { kind: 'stage' };
  const b0 = bossStartClock(s);
  if (clock >= b0 && clock < b0 + BOSS_BANNER_SECONDS) return { kind: 'boss' };
  let start = b0;
  for (let i = 0; i < 3; i++) {
    if (i > 0 && clock >= start && clock < start + PHASE_BANNER_SECONDS) return { kind: 'phase', phase: i as 1 | 2 };
    start += s.boss.phases[i]!.len;
  }
  if (clock >= stageEndClock(s) && clock < stageEndClock(s) + CLEAR_BANNER_SECONDS) return { kind: 'clear' };
  return null;
}

/** Same rule as the endless game's musicMode, plus: the boss fight plays the Rush loop (no new audio). */
export function musicModeFor(i: { chomping: boolean; clock: number; inBoss: boolean }): MusicMode {
  if (i.chomping) return 'chomp';
  if (i.clock >= OVERDRIVE_T) return 'overdrive';
  if (isRush(i.clock) || isSurge(i.clock) || i.inBoss) return 'rush';
  return 'normal';
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- `MusicMode` is the kit's type (`packages/game-kit/src/audio/music.ts:6`), imported as a type only so the test stays Phaser-free.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stageBanners.ts games/neon-rush-stages/src/stageBanners.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage banner windows and boss music mode" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

### Phase 3: Stage 1 plays end to end (ramp, Stormling, clear, retry)

Goal of the phase: with a stage chosen by the saved `stages.selected` (default 1), the game runs the stage, shows the boss bar, clears or fails, shows stage results and restarts the same stage for free. Start tiers, medals and the goal bar are retired. Typecheck is red from Task 13 until Task 21 (PlayScene still imports retired code); Tasks 12-21 are one local batch.

#### Task 12: Stage save: sanitize, unlock, resume, medals, Boss Aid, clear coins
**Goal:** Prove the `stages` save never crashes on garbage, unlocks and selects correctly after a clear or a death (a death never skips or loses the stage), keeps the best medal, switches Boss Aid on after 3 deaths in a row, and pays the designed clear coins.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stageSave.ts`
- Test: `games/neon-rush-stages/src/stageSave.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import {
  BOSS_AID_FAILS, applyStageOutcome, bossAid, clearCoins, defaultStageSave, medalTier, sanitizeStageSave,
} from './stageSave.ts';
import { STAGES } from './stages.ts';

describe('sanitizeStageSave', () => {
  it('garbage becomes a fresh save: only stage 1 unlocked', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}]) expect(sanitizeStageSave(raw)).toEqual(defaultStageSave());
  });
  it('clamps and drops invalid fields', () => {
    const s = sanitizeStageSave({ v: 1, unlocked: 99, selected: -4, medals: { 1: 3, 2: 9, 7: 2, x: 1 }, fails: { 1: -2, 2: 5.9 } });
    expect(s.unlocked).toBe(3);
    expect(s.selected).toBe(1);
    expect(s.medals).toEqual({ 1: 3, 2: 3 });
    expect(s.fails).toEqual({ 2: 5 });
  });
  it('a cleared stage always unlocks the next one, even when `unlocked` is stale', () => {
    expect(sanitizeStageSave({ unlocked: 1, medals: { 1: 1 } }).unlocked).toBe(2);
    expect(sanitizeStageSave({ unlocked: 1, medals: { 3: 1 } }).unlocked).toBe(3);
  });
  it('selected never points at a locked stage', () => {
    expect(sanitizeStageSave({ unlocked: 2, selected: 3 }).selected).toBe(2);
  });
  it('round-trips through JSON', () => {
    const s = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: true, shieldBlocks: 0 }).save;
    expect(sanitizeStageSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('medalTier', () => {
  it('gold with no shield used up, silver with one, bronze otherwise', () => {
    expect([0, 1, 2, 5].map(medalTier)).toEqual([3, 2, 1, 1]);
  });
});

describe('applyStageOutcome', () => {
  it('dying keeps you on the same stage (free restart) and counts the fail', () => {
    const r = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: false, shieldBlocks: 0 });
    expect(r.save).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
    expect(r.firstClear).toBe(false);
    expect(r.unlockedNext).toBeNull();
  });
  it('dying on stage 2 after a stage-1 clear restarts stage 2, never stage 1', () => {
    const cleared = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: true, shieldBlocks: 0 }).save;
    expect(cleared.selected).toBe(2);
    const died = applyStageOutcome(cleared, { stage: 2, cleared: false, shieldBlocks: 0 });
    expect(died.save.selected).toBe(2);
    expect(died.save.unlocked).toBe(2);
  });
  it('the first clear unlocks the next stage, selects it, sets the medal and resets the fail count', () => {
    const failed = applyStageOutcome(defaultStageSave(), { stage: 1, cleared: false, shieldBlocks: 0 }).save;
    const r = applyStageOutcome(failed, { stage: 1, cleared: true, shieldBlocks: 1 });
    expect(r).toMatchObject({ firstClear: true, unlockedNext: 2, tier: 2, previousTier: 0 });
    expect(r.save).toMatchObject({ unlocked: 2, selected: 2, medals: { 1: 2 } });
    expect(r.save.fails).toEqual({});
  });
  it('a replay never lowers the medal and unlocks nothing new', () => {
    const base = { ...defaultStageSave(), unlocked: 2, selected: 1, medals: { 1: 3 as const } };
    const r = applyStageOutcome(base, { stage: 1, cleared: true, shieldBlocks: 4 });
    expect(r.save.medals[1]).toBe(3);
    expect(r.firstClear).toBe(false);
    expect(r.unlockedNext).toBeNull();
    expect(r.save.selected).toBe(2);
  });
  it('clearing the last stage keeps you on it (nothing further to unlock)', () => {
    const base = { ...defaultStageSave(), unlocked: 3, selected: 3 };
    const r = applyStageOutcome(base, { stage: 3, cleared: true, shieldBlocks: 0 });
    expect(r.save.selected).toBe(3);
    expect(r.unlockedNext).toBeNull();
  });
  it('does not mutate its input', () => {
    const base = defaultStageSave();
    applyStageOutcome(base, { stage: 1, cleared: true, shieldBlocks: 0 });
    expect(base).toEqual(defaultStageSave());
  });
});

describe('bossAid', () => {
  it(`switches on after ${BOSS_AID_FAILS} deaths in a row on the same stage`, () => {
    let s = defaultStageSave();
    const flags: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      s = applyStageOutcome(s, { stage: 1, cleared: false, shieldBlocks: 0 }).save;
      flags.push(bossAid(s, 1));
    }
    expect(flags).toEqual([false, false, true, true]);
    expect(bossAid(s, 2)).toBe(false);
  });
});

describe('clearCoins', () => {
  const s1 = STAGES[0]!;
  it('first clear pays the stage bonus plus 10 per medal step above bronze', () => {
    expect(clearCoins(s1, 0, 1)).toBe(30);
    expect(clearCoins(s1, 0, 3)).toBe(50);
  });
  it('replays pay the small amount, plus 10 per medal tier improved', () => {
    expect(clearCoins(s1, 3, 1)).toBe(8);
    expect(clearCoins(s1, 1, 3)).toBe(8 + 20);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stageSave.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./stageSave.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { STAGES, type StageDef } from './stages.ts';

export type MedalTier = 0 | 1 | 2 | 3;
export const MEDAL_IDS = ['', 'bronze', 'silver', 'gold'] as const;

export interface StageSave {
  v: 1;
  /** Highest unlocked stage number. */
  unlocked: number;
  /** Stage the next run starts at (always unlocked): where you died, or the next stage after a clear. */
  selected: number;
  /** Best medal tier per stage number; 0 = not cleared yet. */
  medals: Record<number, MedalTier>;
  /** Consecutive deaths per stage since its last clear (feeds Boss Aid). */
  fails: Record<number, number>;
}

export const BOSS_AID_FAILS = 3;
export const MEDAL_STEP_COINS = 10;

export function defaultStageSave(): StageSave {
  return { v: 1, unlocked: 1, selected: 1, medals: {}, fails: {} };
}

const MAX = STAGES.length;
const int = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : fallback;

export function sanitizeStageSave(raw: unknown): StageSave {
  const out = defaultStageSave();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const medals = rec(o.medals);
  const fails = rec(o.fails);
  for (let n = 1; n <= MAX; n++) {
    const m = int(medals[n], 0, 3, 0);
    if (m > 0) out.medals[n] = m as MedalTier;
    const f = int(fails[n], 0, 99, 0);
    if (f > 0) out.fails[n] = f;
  }
  let unlocked = int(o.unlocked, 1, MAX, 1);
  // A stage cleared always unlocks the next one, even if the saved `unlocked` is stale.
  for (const k of Object.keys(out.medals)) unlocked = Math.max(unlocked, Math.min(MAX, Number(k) + 1));
  out.unlocked = unlocked;
  out.selected = int(o.selected, 1, unlocked, Math.min(unlocked, 1));
  return out;
}

/** Medal for a clear: Gold = no shield used up, Silver = one, Bronze = the rest. */
export function medalTier(shieldBlocks: number): MedalTier {
  return shieldBlocks <= 0 ? 3 : shieldBlocks === 1 ? 2 : 1;
}

export interface StageOutcome { stage: number; cleared: boolean; shieldBlocks: number }
export interface StageResult {
  save: StageSave;
  firstClear: boolean;
  /** Stage number unlocked by this clear, or null. */
  unlockedNext: number | null;
  tier: MedalTier;
  previousTier: MedalTier;
}

export function applyStageOutcome(prev: StageSave, o: StageOutcome): StageResult {
  const save: StageSave = { v: 1, unlocked: prev.unlocked, selected: prev.selected, medals: { ...prev.medals }, fails: { ...prev.fails } };
  const previousTier = prev.medals[o.stage] ?? 0;
  if (!o.cleared) {
    save.fails[o.stage] = (prev.fails[o.stage] ?? 0) + 1;
    save.selected = o.stage;
    return { save, firstClear: false, unlockedNext: null, tier: 0, previousTier };
  }
  const tier = medalTier(o.shieldBlocks);
  save.medals[o.stage] = Math.max(previousTier, tier) as MedalTier;
  delete save.fails[o.stage];
  const next = o.stage + 1;
  let unlockedNext: number | null = null;
  if (next <= MAX && next > save.unlocked) {
    save.unlocked = next;
    unlockedNext = next;
  }
  save.selected = next <= MAX ? next : o.stage;
  return { save, firstClear: previousTier === 0, unlockedNext, tier, previousTier };
}

/** Failed the same stage BOSS_AID_FAILS times in a row: the next try starts with a free shield. */
export function bossAid(save: StageSave, stage: number): boolean {
  return (save.fails[stage] ?? 0) >= BOSS_AID_FAILS;
}

/** Star coins for a clear: first clear pays the stage bonus plus a step per extra medal tier; later clears pay the replay amount plus a step per improvement. */
export function clearCoins(s: StageDef, previousTier: MedalTier, tier: MedalTier): number {
  if (previousTier === 0) return s.firstClearCoins + MEDAL_STEP_COINS * (tier - 1);
  return s.replayCoins + (tier > previousTier ? MEDAL_STEP_COINS * (tier - previousTier) : 0);
}
```
There is deliberately no migration code: the game has its own save namespace (Task 2), so a missing or invalid `stages` key simply yields a fresh save.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageSave.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change; keep `MEDAL_IDS` (used for the results medal name keys `medal.bronze|silver|gold`).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stageSave.ts games/neon-rush-stages/src/stageSave.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage save with unlock, free restart, medals and Boss Aid" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 13: Run config starts at the stage, not at a start tier
**Goal:** Prove `buildRunConfig` takes a stage (clock start, 2 s stage banner, rush index, shield timing relative to the stage) and a Boss Aid flag instead of a start tier.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/runSetup.ts`
- Test: `games/neon-rush-stages/src/runSetup.test.ts` (copied file, edited)

**RED - Write Failing Test**
In `runSetup.test.ts`: add `import { STAGES } from './stages.ts';` and replace the `base` constant and the three tier tests ("defaults", "silver start", "gold start") with:
```ts
const base = { workshop: ws(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: () => 0.5 };

describe('buildRunConfig', () => {
  it('defaults: stage 1, clock 0, 2 s stage banner, no multipliers, no start shield', () => {
    expect(buildRunConfig(base)).toMatchObject({
      stage: 1, startT: 0, grace: 2, assisted: false, speedMul: 1, intervalMul: 1,
      shieldLevel: 0, shieldCapacity: 1, startShieldHits: 0, firstShieldAt: 25, magnetRadius: 0,
      luckLevel: 0, rushIdx: 0,
    });
  });
  it('stage 2 starts at clock 76 with the stage banner, shield timing relative to it, and the 45 s rush already passed', () => {
    const c = buildRunConfig({ ...base, stage: STAGES[1]!, workshop: ws({ shield: 2 }) });
    expect(c).toMatchObject({ stage: 2, startT: 76, grace: 2, firstShieldAt: 76 + 19, rushIdx: 1 });
  });
  it('stage 3 starts at clock 150: both early rushes passed, the first surge (180 s) is next', () => {
    expect(buildRunConfig({ ...base, stage: STAGES[2]! })).toMatchObject({ stage: 3, startT: 150, rushIdx: 2 });
  });
  it('Boss Aid grants one free shield, without stacking on the assist or a start-shield roll', () => {
    expect(buildRunConfig({ ...base, bossAid: true }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: true, assist: { ...DEFAULT_ASSIST, active: true } }).startShieldHits).toBe(1);
    expect(buildRunConfig({ ...base, bossAid: false }).startShieldHits).toBe(0);
  });
```
(the remaining copied tests - workshop levels, start shield roll, assist, boosts - stay as they are inside the same `describe`; delete the old `tier: 'none' as const` from `base` and the two removed tier tests).

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/runSetup.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: assertion failures: `stage` is undefined, `grace` is 0 and `startT` is 0 for stage 2 (the config still reads `tier`)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `runSetup.ts`:
```ts
// imports
import { rushesBefore, ASSIST_INTERVAL_MUL, ASSIST_SPEED_MUL, type AssistState } from './progression.ts';
import type { StageDef } from './stages.ts';

// RunConfig: replace `tier: StartTier;` with
  /** Stage number being played. */
  stage: number;

// buildRunConfig
/** `bossAid`: failed this stage 3 times in a row, start with one free shield (`bossAid()` in stageSave.ts). */
export function buildRunConfig(i: { workshop: Workshop; assist: AssistState; stage: StageDef; rng: () => number; boosts?: RunBoosts; bossAid?: boolean }): RunConfig {
  const { workshop: w, assist, stage, rng } = i;
  const boosts = i.boosts ?? emptyBoosts();
  const startT = stage.clockStart;
  // ... unchanged ...
  if (assisted || i.bossAid === true) freeStartShield = 1;
  // ... unchanged ...
  return {
    stage: stage.n, startT, grace: GRACE_SECONDS,
    // ... the rest of the object is unchanged (assisted, speedMul, intervalMul, shield*, magnetRadius, luckLevel, rushIdx: rushesBefore(startT), ...)
  };
```
(`grace` is always 2 s now: every stage opens with the stage banner.)

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/runSetup.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` is now expected to fail ONLY in files that still use `tier` (`PlayScene.ts`, `results.ts`, `titleExtras.ts`); they are fixed by Tasks 20-21.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Delete the now-unused `tierSeconds`/`StartTier` imports; no behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/runSetup.test.ts games/neon-rush-stages/src/stages.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/runSetup.ts games/neon-rush-stages/src/runSetup.test.ts && git commit -m "feat(neon-rush-stages): ✨ run config starts at the stage and supports Boss Aid" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 14: Retire start tiers from progression; assist retires when stage 1 is cleared
**Goal:** Prove the assist retires once stage 1 has been cleared (it used to retire on owning Bronze), that the loss threshold is a plain 15 s, and that no start-tier code remains.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/progression.ts`
- Test: `games/neon-rush-stages/src/progression.test.ts` (copied file, edited)

**RED - Write Failing Test**
In `progression.test.ts`:
1. Replace the import block with
```ts
import {
  DEFAULT_ASSIST, LOSS_SECONDS, nextLossStreak, runCoins,
  rushesBefore, rushStartAt, sanitizeAssist, updateAssist, type AssistState,
} from './progression.ts';
```
2. Replace every `bronzeOwned` with `stage1Cleared` (line 36 helper `const run = (_score: number, seconds: number, stage1Cleared = false) => ({ seconds, stage1Cleared });` and the calls).
3. Replace the whole `describe('start tiers', ...)` block with
```ts
describe('loss threshold', () => {
  it('is 15 s on its own (the medal table is gone)', () => {
    expect(LOSS_SECONDS).toBe(15);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/progression.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: updateAssist tests fail (the assist does not retire because `stage1Cleared` is ignored; the code still reads `bronzeOwned`)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `progression.ts`:
1. Delete `import { medalSeconds } from './medals.ts';` and replace the `LOSS_SECONDS` lines with
```ts
/** A try that ends before this many seconds counts as a loss (coin floor, assist). Was the Bronze medal time. */
export const LOSS_SECONDS = 15;
```
2. Delete everything from `export type StartTier` through `sanitizeStartTier` (the `START_TIERS`, `tierSeconds`, `availableTiers`, `sanitizeStartTier` block; keep `rushStartAt` and `rushesBefore`).
3. In `updateAssist` rename the parameter field: `run: { seconds: number; stage1Cleared: boolean }` and `run.bronzeOwned` -> `run.stage1Cleared`.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/progression.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Rename the `noBronzeStreak` field comment only if it reads wrong (the saved field name stays, it is persisted in `assist`).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/progression.test.ts games/neon-rush-stages/src/runSetup.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/progression.ts games/neon-rush-stages/src/progression.test.ts && git commit -m "refactor(neon-rush-stages): ♻️ retire start tiers, assist retires on the first stage-1 clear" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 15: Boss missions (and keep the time-agnostic ones)
**Goal:** Prove the mission pool has two new boss missions (reach a boss, defeat bosses), that they read the boss flags of a try, and that the existing missions keep working in stages (rush, survive-in-one-try, graze, stars, runs).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/missions.ts`
- Modify: `games/neon-rush-stages/src/strings.ts` (two mission templates, en + zh-TW)
- Test: `games/neon-rush-stages/src/missions.test.ts` (copied file, edited)

**RED - Write Failing Test**
In `missions.test.ts`:
1. In `describe('pool')` change the title to `has the 10 templates with the spec targets and scopes` and append two rows to the expected array after `['runs', 3, 6, 10, 'total'],`:
```ts
      ['bossReach', 2, 4, 8, 'total'],
      ['bossClear', 1, 2, 4, 'total'],
```
2. `picks uniformly among remaining templates (pool order)`: the last pool entry is now `bossClear`: `expect(drawMission([], 1, () => 0.9999).id).toBe('bossClear');`
3. In `accepts a saved 2.5.0 state ...` the replacement draw now has 8 candidates: change `}, seq(0.5));` to `}, seq(0.3));` (draws `starsTotal`, not the done `shieldBreak`).
4. Append:
```ts
describe('boss missions', () => {
  it('bossReach and bossClear read the boss flags of a try', () => {
    const s = stats({ bossReached: 1, bossCleared: 0 });
    expect([runValue('bossReach', s), runValue('bossClear', s)]).toEqual([1, 0]);
  });
  it('are total-scope and complete at their tier target', () => {
    expect(isComplete({ id: 'bossReach', tier: 1, progress: 1 }, stats({ bossReached: 1 }))).toBe(true);
    expect(isComplete({ id: 'bossClear', tier: 1, progress: 0 }, stats({ bossCleared: 1 }))).toBe(true);
    expect(isComplete({ id: 'bossReach', tier: 1, progress: 0 }, stats({ bossReached: 1 }))).toBe(false);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: the pool test (8 vs 10 templates), `drawMission ... toBe('bossClear')`, and the two boss-mission tests fail
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `missions.ts`:
```ts
export type MissionId =
  | 'nearMiss' | 'survive' | 'starsTotal' | 'starsRun' | 'shieldBreak' | 'chompEat' | 'rush' | 'runs'
  | 'bossReach' | 'bossClear';
// pool: after the 'runs' entry
  { id: 'bossReach', targets: [2, 4, 8], scope: 'total' },
  { id: 'bossClear', targets: [1, 2, 4], scope: 'total' },
// RunStats: add two fields
  /** 1 when this try reached the boss. */ bossReached: number; /** 1 when this try cleared the boss. */ bossCleared: number;
// emptyStats(): add `bossReached: 0, bossCleared: 0`
// runValue(): add
    case 'bossReach': return s.bossReached;
    case 'bossClear': return s.bossCleared;
```
In `strings.ts` (the copied `strings.test.ts` requires a `{t}` template for every pool id): en `'mission.bossReach': 'Reach a boss {t} times', 'mission.bossClear': 'Defeat {t} boss{es}',` and zh-TW `'mission.bossReach': '抵達首領 {t} 次', 'mission.bossClear': '擊敗 {t} 個首領',`. (`{es}` is the existing plural placeholder of `missionLabel`; Defeat 1 boss / 2 bosses.)
`sanitizeMissions` already drops unknown ids and redraws, so a hand-edited save can never crash.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/strings.test.ts games/neon-rush-stages/src/missionLabel.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change. The spec decision: `survive` (seconds in one try, 20/45/75) and `rush` (1/2/4 rushes) stay valid because tries last 85-100 s and every stage ramp has speed events.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/missions.ts games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/strings.ts && git commit -m "feat(neon-rush-stages): ✨ reach-a-boss and defeat-bosses missions" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 16: Run state and settlement for stages
**Goal:** Prove `settleRun` pays try coins plus the stage clear coins once, unlocks the next stage on a first clear, keeps the stage selected after a death, retires the assist on the first stage-1 clear, completes boss missions, and keeps the near-goal bar.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Rewrite: `games/neon-rush-stages/src/runState.ts`
- Rewrite: `games/neon-rush-stages/src/settle.ts`
- Test: `games/neon-rush-stages/src/settle.test.ts` (replace the whole file)

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { DEFAULT_ASSIST } from './progression.ts';
import { emptyStats, type MissionState } from './missions.ts';
import { emptyWorkshop, type Workshop } from './workshop.ts';
import type { RunState } from './runState.ts';
import { defaultStageSave } from './stageSave.ts';
import { nearGoal, settleRun, type Saved } from './settle.ts';

const rng = () => 0.5;
const maxed = (): Workshop => ({ shield: 5, shieldStack: 5, startShield: 5, magnet: 5, luck: 5, grazeCharge: 3 });
const ms = (o: Partial<MissionState> = {}): MissionState => ({
  active: [
    { id: 'runs', tier: 1, progress: 0 },
    { id: 'chompEat', tier: 1, progress: 0 },
    { id: 'starsRun', tier: 1, progress: 0 },
  ],
  stars: 0, rank: 1, completedCount: 0, ...o,
});
const saved = (o: Partial<Saved> = {}): Saved => ({
  coins: 20, lossStreak: 0, assist: { ...DEFAULT_ASSIST }, stages: defaultStageSave(),
  missions: ms(), workshop: emptyWorkshop(), ownedSkins: ['cyan'], ...o,
});
const run = (o: Partial<RunState> = {}, st: Partial<RunState['stats']> = {}): RunState => ({
  stage: 1, outcome: 'fail', clock: 0, seconds: 0, stars: 0,
  stats: { ...emptyStats(), runs: 1, ...st }, ...o,
});

describe('nearGoal', () => {
  it('fresh workshop -> shield level 1 at 15', () => {
    expect(nearGoal(emptyWorkshop(), ['cyan'])).toEqual({ kind: 'workshop', id: 'shield', level: 1, cost: 15 });
  });
  it('picks the cheapest row, ties by order', () => {
    const w = { ...emptyWorkshop(), shield: 2 };
    expect(nearGoal(w, ['cyan'])).toEqual({ kind: 'workshop', id: 'shieldStack', level: 1, cost: 15 });
    expect(nearGoal({ ...w, shieldStack: 1 }, ['cyan'])).toEqual({ kind: 'workshop', id: 'startShield', level: 1, cost: 15 });
  });
  it('all maxed -> cheapest locked skin', () => {
    expect(nearGoal(maxed(), ['cyan'])).toEqual({ kind: 'skin', id: 'lime', level: 0, cost: 30 });
  });
  it('everything owned -> null', () => {
    expect(nearGoal(maxed(), ['cyan', 'lime', 'orb', 'tri', 'diamond', 'hex', 'star', 'prism'])).toBeNull();
  });
});

describe('settleRun', () => {
  it('first short death: floor loses to base, stage stays selected, no stage coins', () => {
    const s = settleRun(run({ clock: 12, seconds: 12, stars: 3 }), saved(), rng);
    expect(s.lossStreak).toBe(1);
    expect(s.coin.coins).toBe(5);
    expect(s.stageCoins).toBe(0);
    expect(s.coinsAfter).toBe(25);
    expect(s.assist.active).toBe(false);
    expect(s.stages.save).toMatchObject({ unlocked: 1, selected: 1, fails: { 1: 1 } });
  });
  it('second near-instant death activates the assist and applies the coin floor', () => {
    const s = settleRun(run({ clock: 3, seconds: 3 }), saved({
      lossStreak: 1, assist: { zeroStreak: 1, noBronzeStreak: 1, active: false, retired: false },
    }), rng);
    expect(s.assist.active).toBe(true);
    expect(s.coin).toMatchObject({ coins: 4, floorApplied: true });
  });
  it('clearing stage 1 pays the first-clear bonus, unlocks stage 2 and retires the assist for good', () => {
    const s = settleRun(
      run({ outcome: 'clear', clock: 85, seconds: 85, stars: 2 }, { shieldBlocks: 0, bossReached: 1, bossCleared: 1 }),
      saved({ assist: { zeroStreak: 0, noBronzeStreak: 2, active: true, retired: false } }), rng,
    );
    expect(s.stages).toMatchObject({ firstClear: true, unlockedNext: 2, tier: 3 });
    expect(s.stageCoins).toBe(50);
    expect(s.coin.base).toBe(2 + 17);
    expect(s.assist).toMatchObject({ retired: true, active: false });
    expect(s.coinsAfter).toBe(20 + s.coin.coins + 50 + s.missionCoins);
  });
  it('a replay clear pays the small replay amount', () => {
    const st = { ...defaultStageSave(), unlocked: 2, selected: 1, medals: { 1: 3 as const } };
    const s = settleRun(run({ outcome: 'clear', clock: 85, seconds: 85 }, { shieldBlocks: 3 }), saved({ stages: st }), rng);
    expect(s.stageCoins).toBe(8);
    expect(s.stages.firstClear).toBe(false);
  });
  it('mission completion flows through; the multiplier uses the pre-run rank', () => {
    const st = ms({ stars: 4, rank: 1, active: [
      { id: 'starsRun', tier: 2, progress: 0 },
      { id: 'chompEat', tier: 3, progress: 0 },
      { id: 'runs', tier: 3, progress: 0 },
    ] });
    const s = settleRun(run({ clock: 40, seconds: 40, stars: 6 }, { stars: 6, chompEats: 2 }), saved({ missions: st }), rng);
    expect(s.missions.completed.map((m) => m.id)).toEqual(['starsRun']);
    expect(s.missions.rankAfter).toBe(2);
    expect(s.coin.multiplier).toBe(1);
    expect(s.missionCoins).toBe(40);
  });
  it('a boss mission completes from the run stats', () => {
    const st = ms({ active: [
      { id: 'bossReach', tier: 1, progress: 1 },
      { id: 'bossClear', tier: 1, progress: 0 },
      { id: 'runs', tier: 3, progress: 0 },
    ] });
    const s = settleRun(run({ outcome: 'clear', clock: 85, seconds: 85 }, { bossReached: 1, bossCleared: 1 }), saved({ missions: st }), rng);
    expect(s.missions.completed.map((m) => m.id).sort()).toEqual(['bossClear', 'bossReach']);
  });
  it('goal bar balances', () => {
    const s = settleRun(run({ clock: 15, seconds: 15, stars: 3 }), saved({ coins: 10 }), rng);
    expect(s.goalFrom).toBe(10);
    expect(s.goalTo).toBe(16);
    expect(s.goal).toEqual({ kind: 'workshop', id: 'shield', level: 1, cost: 15 });
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/settle.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: failures: `saved.stages` is unused, `s.stageCoins` / `s.stages` are undefined (old `settleRun` still reads `medals` / `startTier`)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
Replace `runState.ts` with:
```ts
import type { RunStats } from './missions.ts';

/** Registry key the play scene writes before game over, for the results hook. */
export const RUN_STATE_KEY = 'dd:run';

export interface RunState {
  /** Stage number played. */
  stage: number;
  /** clear: the boss script ran to its end. fail: a fatal hit (or End run). */
  outcome: 'clear' | 'fail';
  /** Difficulty clock at the end (whole seconds). */
  clock: number;
  /** Real seconds survived this try: floor(clock - stage.clockStart). Earns coins. */
  seconds: number;
  stars: number;
  /** stats.runs = 1; bossReached / bossCleared are 0 or 1. */
  stats: RunStats;
}
```
Replace `settle.ts` with (the `nearGoal` function is the copied one, unchanged):
```ts
import { SKINS } from './economy.ts';
import { applyRun, rankMultiplier, type ApplyResult, type MissionState } from './missions.ts';
import {
  nextLossStreak, runCoins, updateAssist,
  type AssistState, type CoinResult,
} from './progression.ts';
import type { RunState } from './runState.ts';
import { applyStageOutcome, clearCoins, type StageResult, type StageSave } from './stageSave.ts';
import { stageByNumber } from './stages.ts';
import { maxLevel, nextCost, UPGRADE_IDS, type Workshop } from './workshop.ts';

export interface Saved {
  coins: number; lossStreak: number; assist: AssistState;
  stages: StageSave;
  missions: MissionState; workshop: Workshop; ownedSkins: string[];
}

export interface Goal { kind: 'workshop' | 'skin'; id: string; level: number; cost: number }

export function nearGoal(workshop: Workshop, ownedSkins: readonly string[]): Goal | null {
  const cheapest = (list: Goal[]): Goal | null =>
    list.reduce<Goal | null>((best, g) => (best === null || g.cost < best.cost ? g : best), null);
  const rows: Goal[] = [];
  for (const id of UPGRADE_IDS) {
    const cost = nextCost(workshop[id], maxLevel(id));
    if (cost !== null) rows.push({ kind: 'workshop', id, level: workshop[id] + 1, cost });
  }
  if (rows.length > 0) return cheapest(rows);
  const skins: Goal[] = SKINS.filter((s) => !ownedSkins.includes(s.id)).map((s) => ({ kind: 'skin', id: s.id, level: 0, cost: s.cost }));
  return cheapest(skins);
}

export interface Settled {
  coin: CoinResult;
  /** Star coins for clearing the stage (first clear, replay, medal steps); 0 on a death. */
  stageCoins: number;
  /** Star coins from completed missions (20 x tier each). */
  missionCoins: number;
  coinsAfter: number;
  lossStreak: number; assist: AssistState;
  stages: StageResult;
  missions: ApplyResult;
  goal: Goal | null;
  goalFrom: number; goalTo: number;
}

export function settleRun(run: RunState, saved: Saved, rng: () => number): Settled {
  const stage = stageByNumber(run.stage);
  const cleared = run.outcome === 'clear';
  const lossStreak = nextLossStreak(saved.lossStreak, run.seconds);
  const coin = runCoins({
    seconds: run.seconds, stars: run.stars, lossStreak,
    rankMultiplier: rankMultiplier(saved.missions.rank),
  });
  const stages = applyStageOutcome(saved.stages, { stage: run.stage, cleared, shieldBlocks: run.stats.shieldBlocks });
  const stageCoins = cleared ? clearCoins(stage, stages.previousTier, stages.tier) : 0;
  // The assist retires for good once stage 1 has ever been cleared.
  const assist = updateAssist(saved.assist, { seconds: run.seconds, stage1Cleared: (stages.save.medals[1] ?? 0) > 0 });
  const missions = applyRun(saved.missions, run.stats, rng);
  const missionCoins = missions.coinsGained;
  const coinsAfter = saved.coins + coin.coins + stageCoins + missionCoins;
  return {
    coin, stageCoins, missionCoins, coinsAfter, lossStreak, assist, stages, missions,
    goal: nearGoal(saved.workshop, saved.ownedSkins),
    goalFrom: saved.coins, goalTo: coinsAfter,
  };
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/stageSave.test.ts games/neon-rush-stages/src/missions.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change. The coin multiplier from rank applies to try coins only; stage coins are never multiplied or doubled by the rewarded x2.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/settle.test.ts games/neon-rush-stages/src/progression.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/runState.ts games/neon-rush-stages/src/settle.ts games/neon-rush-stages/src/settle.test.ts && git commit -m "feat(neon-rush-stages): ✨ settle stage outcome, clear coins, assist retirement and boss missions" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 17: Stage, boss and progress strings in both languages
**Goal:** Prove every stage name, boss name, banner, bar label and progress text exists in en and zh-TW and formats through the real i18n.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/strings.ts`
- Create: `games/neon-rush-stages/src/stringsStages.test.ts`

**RED - Write Failing Test**
```ts
// games/neon-rush-stages/src/stringsStages.test.ts
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { BOSSES } from './bossScript.ts';
import { progressText, stageResultsText } from './stageProgress.ts';
import { STAGES } from './stages.ts';
import { strings } from './strings.ts';

const KEYS = [
  'stageBanner', 'bossBanner', 'bossPhase', 'stageClear', 'goal.boss', 'goal.bossLeft',
  'progressCleared', 'progressAt', 'progressLabel', 'progressBest', 'resultTitleClear',
  ...STAGES.map((s) => `stage.${s.n}.name`),
  ...Object.values(BOSSES).map((b) => `boss.${b.id}`),
];

describe('stage strings', () => {
  it('every key exists in en and zh-TW', () => {
    for (const loc of ['en', 'zh-TW']) for (const k of KEYS) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
  });
  it('en and zh-TW still define the same keys', () => {
    expect(Object.keys(strings['zh-TW']!).sort()).toEqual(Object.keys(strings.en!).sort());
  });
  it('progress texts format through i18n without leftover braces', () => {
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      for (const score of [100, 163, 250]) expect(progressText(t, score), `${loc} ${score}`).not.toMatch(/[{}]/);
      expect(stageResultsText(t, 100, 163).best).not.toMatch(/[{}]/);
    }
    expect(progressText(createI18n(strings, 'en'), 163)).toBe('Stage 2 - 63%');
    expect(progressText(createI18n(strings, 'zh-TW'), 200)).toBe('第 2 關通過');
  });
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
- Failure message is expected: `en stageBanner` is undefined (keys not added yet)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `strings.ts` add to the `en:` object (next to the other results/goal keys):
```ts
    stageBanner: 'STAGE {n}',
    'stage.1.name': 'Night Sky',
    'stage.2.name': 'Dusk Drift',
    'stage.3.name': 'Thunder Fields',
    'boss.stormling': 'Stormling',
    'boss.gloomWhale': 'Gloom Whale',
    'boss.thunderTitan': 'Thunder Titan',
    bossBanner: 'BOSS: {boss}',
    bossPhase: 'PHASE {n}',
    stageClear: 'STAGE CLEAR!',
    'goal.boss': 'Boss in {n} s',
    'goal.bossLeft': '{boss}  {n} s',
    progressCleared: 'Stage {n} cleared',
    progressAt: 'Stage {n} - {p}%',
    progressLabel: 'Progress',
    progressBest: 'Best',
    resultTitleClear: 'Stage clear!',
```
and to the `'zh-TW':` object:
```ts
    stageBanner: '第 {n} 關',
    'stage.1.name': '夜空',
    'stage.2.name': '黃昏漂流',
    'stage.3.name': '雷霆原野',
    'boss.stormling': '雷寶寶',
    'boss.gloomWhale': '陰雲鯨',
    'boss.thunderTitan': '雷霆巨人',
    bossBanner: '首領：{boss}',
    bossPhase: '第 {n} 階段',
    stageClear: '過關！',
    'goal.boss': '首領 {n} 秒後登場',
    'goal.bossLeft': '{boss}  {n} 秒',
    progressCleared: '第 {n} 關通過',
    progressAt: '第 {n} 關 · {p}%',
    progressLabel: '進度',
    progressBest: '最佳',
    resultTitleClear: '過關！',
```
The retired endless keys (`tierStart.*`, `tier*`, `goal.medal`, `goal.best`, `resultNext`, `survived`, `medal.neon|diamond|legend`) are removed in Task 35 once no code reads them.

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
- Keep the new keys grouped under one comment line `// stages and bosses`.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stringsStages.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsStages.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage, boss and progress strings (en + zh-TW)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 18: Kit: a `progress` score format with its own best key
**Goal:** Prove the kit can measure a run as campaign progress: plain-integer display fallback and a dedicated best-score key, without touching points/time (dodge-drop unaffected).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `packages/game-kit/src/scoreFormat.ts`
- Test: `packages/game-kit/src/scoreFormat.test.ts`

**RED - Write Failing Test**
Append to `packages/game-kit/src/scoreFormat.test.ts`:
```ts
describe('progress format', () => {
  it('shows a plain integer (the game supplies the real text through resultsText)', () => {
    expect(formatScore(163, 'progress')).toBe('163');
  });
  it('has its own best key, so a time or points best is never read as progress', () => {
    expect(bestKeyFor('neon-rush-stages', 'progress')).toBe('neon-rush-stages:bestProgress');
    expect(bestKeyFor('dodge-drop', 'time')).toBe('dodge-drop:bestTime');
    expect(bestKeyFor('dodge-drop', undefined)).toBe('dodge-drop:best');
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run packages/game-kit/src/scoreFormat.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `expected 'neon-rush-stages:best' to be 'neon-rush-stages:bestProgress'`
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `packages/game-kit/src/scoreFormat.ts`:
```ts
/** How a game's run result is measured: points (default), survival time in whole seconds, or campaign progress (stage*100 + percent). */
export type ScoreFormat = 'points' | 'time' | 'progress';
// formatScore is unchanged: any format other than 'time' prints a plain integer.
export function bestKeyFor(slug: string, format: ScoreFormat | undefined): string {
  if (format === 'time') return `${slug}:bestTime`;
  if (format === 'progress') return `${slug}:bestProgress`;
  return `${slug}:best`;
}
```
`manifest.ts` (`scoreFormat?: 'points' | 'time'`, line 53 and 159) is NOT changed: the new game does not declare a manifest scoreFormat (Task 2), so the lobby keeps showing nothing for it.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run packages/game-kit/src/scoreFormat.test.ts && npx vitest run packages games/dodge-drop`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- The whole `packages/*` and `games/dodge-drop` suites pass (additive change).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- In `games/neon-rush-stages/src/identity.test.ts` drop the `as never` cast on `'progress'` (the type now allows it).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run packages/game-kit games/dodge-drop games/neon-rush-stages/src/identity.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add packages/game-kit/src/scoreFormat.ts packages/game-kit/src/scoreFormat.test.ts games/neon-rush-stages/src/identity.test.ts && git commit -m "feat(game-kit): ✨ progress score format with its own best-score key" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 19: Kit results overlay: opt-in text overrides and retry-hint flag
**Exception Type:** Rendering-only (Phaser scene text) plus two optional definition fields
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `packages/game-kit/src/defineGame.ts` (next to `results?` at line 38)
- Modify: `packages/game-kit/src/scenes/GameOverScene.ts` (`showResults`, lines 181-251)
- Modify: `packages/game-kit/src/index.ts` (export `ResultsText`)
- Modify: `games/neon-rush-stages/src/main.ts`

**Implementation**
The texts themselves are tested (`stageResultsText`, Tasks 10 and 17); this task only draws them.
1. `defineGame.ts`:
```ts
/** Optional overrides for the kit's results overlay text (all fields optional). */
export interface ResultsText { title?: string; scoreLabel?: string; score?: string; best?: string }
// inside GameDefinition, after `results?`:
  /** Per-run text overrides (title, score label, big score line, best line). Games that do not set it are unchanged. */
  resultsText?: (scene: Phaser.Scene, score: number, best: number) => ResultsText;
  /** The game's results hook draws its own Play again control: the kit hides "Tap anywhere to retry" (tap anywhere, Space and Enter still retry). */
  resultsOwnsRetryHint?: boolean;
```
2. `GameOverScene.showResults()`: right after `const y = ...` add `const rt = kit.def.resultsText?.(this, this.score, kit.session.best) ?? {};` then use it:
- title line (192): `this.add.text(cx, y(0.13, 0.17), rt.title ?? kit.t('gk.gameOver'), this.style(60, theme.text)).setOrigin(0.5);`
- score label (196): `rt.scoreLabel ?? kit.t(format === 'time' ? 'gk.time' : 'gk.score')`
- big score (197-205): create the text with `'0'`; if `rt.score !== undefined` call `scoreText.setText(rt.score)` and skip the counter tween (keep the tween for games without the override); shrink with `scoreText.setScale(Math.min(1, (width * 0.8) / scoreText.width))` when the override is wider than 80 % of the canvas ("Stage 2 cleared" is long).
- best line (214): `rt.best ?? (kit.t(format === 'time' ? 'gk.bestTime' : 'gk.best') + ': ' + show(kit.session.best))`
- tap hint (226-227): wrap in `if (!kit.def.resultsOwnsRetryHint) { ... }`.
3. `index.ts`: `export type { ResultsText } from './defineGame.ts';` (next to the other defineGame exports).
4. `games/neon-rush-stages/src/main.ts`: replace `scoreFormat: 'time',` and its comment with
```ts
  // Campaign progress is the result: stage * 100 + percent (a clear of stage n = n * 100); best = furthest progress.
  scoreFormat: 'progress',
  resultsOwnsRetryHint: true,
  resultsText: (scene, score, best) => { const kit = getKit(scene); return stageResultsText((k) => kit.t(k), score, best); },
```
and add `getKit` to the `@gf/game-kit` import and `import { stageResultsText } from './stageProgress.ts';`.

**Verification**
Run: `npm run typecheck 2>&1 | grep 'error TS' | grep -v 'neon-rush-stages/src/PlayScene.ts' ; npx vitest run packages games/dodge-drop && npx playwright test e2e/results.spec.ts --reporter=line`

Confirm:
- The `typecheck | grep` pipeline prints nothing (remaining errors are only in `neon-rush-stages/src/PlayScene.ts`, fixed in Task 21).
- `packages/*` and `games/dodge-drop` tests pass; `e2e/results.spec.ts` (other games' results screens, flags absent) still passes: their results screens are unchanged.
- (Visual check of the new texts happens in Tasks 21 and 35 screenshots.)
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add packages/game-kit/src/defineGame.ts packages/game-kit/src/scenes/GameOverScene.ts packages/game-kit/src/index.ts games/neon-rush-stages/src/main.ts && git commit -m "feat(game-kit): ✨ opt-in results text overrides and retry-hint flag; stages use the progress format" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 20: Retire medals and the goal bar; minimal results and title for stages
**Exception Type:** Rendering/wiring (scene code) plus dead-code removal; no new behavior beyond Tasks 12-16
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval): rendering/scene wiring and deletion of dead code; every behavior it wires is test-driven in Tasks 12-16.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Delete: `games/neon-rush-stages/src/medals.ts`, `medals.test.ts`, `goalBar.ts`, `goalBar.test.ts`
- Modify: `games/neon-rush-stages/src/results.ts` (lines 1-125 data flow; layout is polished in Tasks 34-35)
- Modify: `games/neon-rush-stages/src/titleExtras.ts` (remove the start-tier chips; stage chips come in Task 33)

**Implementation**
1. `git rm games/neon-rush-stages/src/medals.ts games/neon-rush-stages/src/medals.test.ts games/neon-rush-stages/src/goalBar.ts games/neon-rush-stages/src/goalBar.test.ts`.
2. `results.ts` (data flow only):
   - imports: remove `mergeMedals`, `sanitizeStartTier`, `nextGoal`; add `import { sanitizeStageSave } from './stageSave.ts';`, `import { stageByNumber } from './stages.ts';`.
   - `const EMPTY: RunState = { stage: 1, outcome: 'fail', clock: 0, seconds: 0, stars: 0, stats: emptyStats() };`
   - headline (lines 65-70):
```ts
const stageName = kit.t('stageBanner').replace('{n}', String(run.stage)) + ' - ' + kit.t('stage.' + run.stage + '.name');
const headline = run.outcome === 'clear' ? kit.t('stageClear') : stageName;
```
     (drop the `stageByNumber` import if unused).
   - the `Promise.all` reads: replace the `startTier` and `medals` reads by `save.getJSON<unknown>('stages', null)`; build `const saved: Saved = { coins, lossStreak, assist: sanitizeAssist(rawAssist), stages: sanitizeStageSave(rawStages), missions: ..., workshop, ownedSkins }`.
   - persist: `credit(settled.coin.coins + settled.stageCoins + settled.missionCoins);` and in the `chain` replace the `startTier` save with `await save.setJSON('stages', settled.stages.save);`.
   - `render()`: `let earnedTotal = coin.coins + mCoins + s.stageCoins;` (and the x2 branch: `earnedTotal = coin.coins * 2 + mCoins + s.stageCoins`).
   - `__dd.results` hook object: remove `startTier`; add `stage: run.stage, outcome: run.outcome, stages: settled.stages.save, stageCoins: settled.stageCoins, firstClear: settled.stages.firstClear, unlockedNext: settled.stages.unlockedNext`.
3. `titleExtras.ts`: delete the `TIERS` constant (lines 14-19), the `medals`/`tier` variables, the whole "Start chips" block (lines 104-136) and `drawLock` if unused (Task 33 re-adds a lock), remove `mergeMedals`, `availableTiers`, `sanitizeStartTier`, `StartTier` imports, and in `load()` drop the `medals` and `startTier` reads (`rawMedals`, `rawTier`) and their return fields.

**Verification**
Run: `npx vitest run games/neon-rush-stages && npm run typecheck 2>&1 | grep 'error TS' | grep -v 'neon-rush-stages/src/PlayScene.ts'`

Confirm:
- All pure suites pass; the typecheck pipeline prints nothing (errors only in PlayScene.ts).
- `grep -rn "medals\|StartTier\|nextGoal" games/neon-rush-stages/src --include=*.ts -l` lists only `PlayScene.ts`.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src && git commit -m "refactor(neon-rush-stages): ♻️ retire medals, goal bar and start tiers; results and title read the stage save" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 21: Stage 1 plays end to end (E2E-driven): ramp, boss phases, clear, free retry
**Goal:** Prove through the real game that a stage runs ramp -> 3 boss phases -> clear, that the results unlock the next stage and pay the first-clear coins, and that a death keeps the same stage selected and Play again restarts it at its own start clock.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts`

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
const stats = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.stats());
const warp = (page: Page, s: number) => page.evaluate((x) => (window as unknown as NW).__dd!.warp(x), s);
const results = (page: Page) => page.evaluate(() => (window as unknown as NW).__dd!.results);
const waitOver = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as NW).__gk!.activeScenes.includes('GKGameOver'), undefined, { timeout: 10_000 });
  await page.waitForFunction(() => (window as unknown as NW).__dd?.results !== undefined);
};

test('stage 1: ramp, three boss phases, clear; results unlock stage 2 and pay the first-clear coins', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true); // god mode: hits are harmless, the test drives the clock with warp
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect(await stats(page)).toMatchObject({ stage: 1, phase: 'ramp', won: false });
  await warp(page, 56); // ramp is 55 s
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'boss');
  expect(await stats(page)).toMatchObject({ phase: 'boss', bossPhase: 0, bossReached: 1 });
  await warp(page, 11);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 1);
  await warp(page, 10);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 2);
  await warp(page, 10); // past the 30 s boss
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().won === true);
  await waitOver(page);
  const r = await results(page);
  expect(r).toMatchObject({ stage: 1, outcome: 'clear', firstClear: true, unlockedNext: 2 });
  expect(r.stageCoins).toBeGreaterThanOrEqual(30);
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2 });
  expect(errors).toEqual([]);
});

test('dying keeps the stage selected; Play again restarts it from the stage start, free', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 2, selected: 2, medals: { 1: 3 }, fails: {} }) });
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect(await stats(page)).toMatchObject({ stage: 2, phase: 'ramp' });
  expect((await stats(page)).t).toBeGreaterThanOrEqual(76);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  expect(await results(page)).toMatchObject({ stage: 2, outcome: 'fail', stageCoins: 0 });
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}')).toMatchObject({ unlocked: 2, selected: 2, fails: { 2: 1 } });
  await page.waitForTimeout(600); // the kit ignores taps for 400 ms after the overlay opens
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing' && (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect((await stats(page)).t).toBeLessThan(80); // back at the stage-2 start clock (76), not at 0 and not at stage 1
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior per test (clear flow; death -> retry same stage)
- Real game, no mocks; `warp` and `kill` are the existing test-hook pattern (`__GK_TEST_HOOKS__` only)

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g 'stage 1|dying keeps'`

Confirm:
- Test fails (not errors)
- Failure message is expected: the build fails with errors such as `"sanitizeStartTier" is not exported by "src/progression.ts"` / `Could not resolve ./medals.ts` (the scene still uses the code Tasks 14 and 20 retired). That IS the red state: the e2e cannot pass until PlayScene is wired for stages. If you stub the imports to get past the build, the tests then fail with `stats().stage` undefined / no `kill` hook
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
All edits are in `games/neon-rush-stages/src/PlayScene.ts` (line numbers are the copied dodge-drop file).
**A. Imports (12-36).** Remove `sanitizeStartTier` from the `./progression.ts` import, delete the `./goalBar.ts` and `./medals.ts` imports (lines 19-20), add:
```ts
import { barState, progressScore } from './stageProgress.ts';
import { bossAid, sanitizeStageSave } from './stageSave.ts';
import { STAGES, phaseAt, stageByNumber, type StageDef } from './stages.ts';
```
**B. Fields (around 160-195).** Delete `private earned: MedalId[]` and `private goalState: Goal` (and their initialisers); add:
```ts
  private stage: StageDef = STAGES[0]!;
  private won = false;
  private bossSeen = false;
  private bossPhaseShown = -1;
```
**C. `create()`.**
- Replace `this.earned = [];` (246) with `this.won = false; this.bossSeen = false; this.bossPhaseShown = -1; this.stage = STAGES[0]!;`
- Line 253: `this.cfg = buildRunConfig({ workshop: emptyWorkshop(), assist: DEFAULT_ASSIST, stage: STAGES[0]!, rng: this.rng });`
- `__dd.stats()` (309-326): replace `startTier: this.cfg.tier,` and `medals: [...this.earned],` with
```ts
          stage: this.stage.n,
          phase: phaseAt(this.stage, this.t).kind,
          bossPhase: ((): number => { const p = phaseAt(this.stage, this.t); return p.kind === 'boss' ? p.phase : -1; })(),
          won: this.won,
          bossReached: this.stats.bossReached,
```
  replace the `goal:` hook (339) with `stageBar: () => ({ text: this.goalText.text, ...barState(this.stage, this.t) }),` and add next to `warp`:
```ts
        /** Test hook: die now (same path as a fatal hit). */
        kill: () => { if (!this.dead) { this.dead = true; void this.die(); } },
```
- Save read (355-366): replace the `startTier` and `medals` reads by one `save.getJSON<unknown>('stages', null),`, rename the destructured `rawTier, rawMedals` to `rawStages`, delete `const tier = sanitizeStartTier(...)`, and build the config from the stage:
```ts
      const stageSave = sanitizeStageSave(rawStages);
      this.stage = stageByNumber(stageSave.selected);
      const cfg = buildRunConfig({ workshop: ws, assist: sanitizeAssist(rawAssist), stage: this.stage, rng: this.rng, boosts, bossAid: bossAid(stageSave, this.stage.n) });
```
  scheduler (386): `new SpawnScheduler(this.rng, W, true, { speedMul: cfg.speedMul, intervalMul: cfg.intervalMul, startT: cfg.startT, stage: this.stage })`.
  Line 396: replace the `if (cfg.grace > 0) this.graceBanner.setText(this.kit.t(`tierStart...`))` line with
```ts
      this.graceBanner.setText(this.kit.t('stageBanner').replace('{n}', String(this.stage.n)) + '\n' + this.kit.t('stage.' + this.stage.n + '.name'));
```
**D. `update()` (657).** Delete `this.updateMedals(prev, this.t);` (and the now unused `const prev = this.t;`); after `this.checkMissions(dt);` add `this.updateStage();`.
**E. Replace the "medals" section (1325-1394: `updateMedals`, `showMedalToast`) with the stage logic:**
```ts
  // ------------------------------------------------------------------ stage

  /** Boss entry, phase changes and the win, from the difficulty clock. */
  private updateStage(): void {
    if (this.won) return;
    const p = phaseAt(this.stage, this.t);
    if (p.kind === 'boss' && !this.bossSeen) {
      this.bossSeen = true;
      this.stats.bossReached = 1;
      this.kit.audio.sfx('rush');
    }
    if (p.kind === 'boss' && p.phase !== this.bossPhaseShown) {
      this.bossPhaseShown = p.phase;
      if (p.phase > 0) this.kit.audio.sfx('rush');
    }
    if (p.kind === 'clear') this.winStage();
  }

  /** The boss script ran to its end while alive: blocks dissolve, plane is safe, results open after 2 s. */
  private winStage(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.stats.bossCleared = 1;
    this.invuln = 99;
    this.pending = [];
    this.kit.audio.sfx('medal');
    for (const b of this.blocks) {
      if (!b.active) continue;
      b.active = false;
      b.img.setVisible(false);
      this.fx.burst(b.x, b.y, { color: BLOCK_PINK, count: 10, speed: 300, lifespanMs: 400 });
    }
    this.time.delayedCall(2000, () => {
      if (!this.sys.isActive() || this.dead) return;
      this.dead = true; // freezes the clock and the scheduler like a death does
      void this.die(false, 'clear');
    });
  }
```
**F. Fatal hit (1315-1322).** Immediately before `if (this.dead) return; this.dead = true; void this.die();` insert
```ts
    if (this.won) { b.active = false; b.img.setVisible(false); return; } // the stage is won: nothing can hurt the plane
```
**G. `die()` (1404-1446)** gets the outcome:
```ts
  private async die(quit = false, outcome: 'clear' | 'fail' = 'fail'): Promise<void> {
    const id = this.runId;
    const col = this.skinColor();
    const effects = !quit && outcome === 'fail'; // a clear has no death effects and keeps the plane on screen
    if (effects) {            // was `if (!quit) {` (hit stop, shake, flash, playDeath)
      ...unchanged body...
    }
    ... (hint/tutorial/toast cleanup unchanged) ...
    this.player.setVisible(outcome === 'clear');    // was setVisible(false)
    ...
    if (effects) {            // was `if (!quit) {` (death sfx and slow-mo)
      ...unchanged body...
    }
    this.fx.clearPops();
    const clock = Math.floor(this.t);
    const state: RunState = {
      stage: this.stage.n, outcome, clock,
      seconds: Math.floor(this.t - this.runStartT),
      stars: this.stars,
      stats: { ...this.stats, runs: 1 },
    };
    this.registry.set(RUN_STATE_KEY, state);
    void this.kit.gameOver(progressScore(this.stage, outcome, this.t), quit || outcome === 'clear' ? undefined : { revive: () => this.revive() });
  }
```
**H. `updateGoal()` (1561) becomes the stage bar** (keep the method name and the `lastGoalKey` caching so `updateHud` is unchanged):
```ts
  /** Ramp: "Boss in N s" with a filling bar; boss: boss name + seconds left with a draining bar. */
  private updateGoal(): void {
    const b = barState(this.stage, this.t);
    const label = b.mode === 'ramp'
      ? this.kit.t('goal.boss').replace('{n}', String(b.seconds))
      : b.mode === 'boss'
        ? this.kit.t('goal.bossLeft').replace('{boss}', this.kit.t('boss.' + this.stage.boss.id)).replace('{n}', String(b.seconds))
        : '';
    const key = `${label}|${Math.round(b.frac * 100)}`;
    if (key === this.lastGoalKey) return;
    this.lastGoalKey = key;
    this.goalText.setText(label).setVisible(label !== '');
    const landscape = this.frame.mode === 'landscape';
    const bw = landscape ? 380 : 220;
    const bh = landscape ? 14 : 6;
    const by = this.anchors.goal.y + (landscape ? 52 : 38);
    const color = b.mode === 'boss' ? this.kit.theme.danger : this.kit.theme.accent;
    this.goalBar.clear();
    this.goalBar.fillStyle(0x3a2f66, 0.85).fillRoundedRect(this.anchors.goal.x, by, bw, bh, bh / 2);
    if (b.frac > 0) this.goalBar.fillStyle(color, 1).fillRoundedRect(this.anchors.goal.x, by, Math.max(bh, bw * b.frac), bh, bh / 2);
  }
```
**I.** Delete every remaining reference to `MEDALS`, `MedalId`, `earned`, `goalState`, `cfg.tier` (the compiler lists them). `cfg.grace` / `GRACE_SECONDS` stay (the 2 s stage banner reuses `graceBanner`).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `npm run typecheck` is clean again (0 errors) for the first time since Task 13.
- Both new e2e tests pass; the smoke test of the new game passes (`npm run test:smoke`).
- Manual 3-minute play in `npm run dev -w @gf-game/neon-rush-stages`: the stage banner shows, the bar reads "Boss in N s", then the boss name with a draining bar, then results.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Extract nothing new; confirm `grep -n "medal\|tier\|goalState" games/neon-rush-stages/src/PlayScene.ts` prints nothing.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/PlayScene.ts e2e/neon-rush-stages.spec.ts && git commit -m "feat(neon-rush-stages): ✨ stages run end to end: ramp, boss script, clear, free retry" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 22: Boss bar polish: notches, phase pips, bigger bar in the boss
**Exception Type:** Rendering-only (Phaser Graphics HUD)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (`updateGoal`, the goal text/bar objects built in `buildHud` ~600-611)
- Test (existing, must stay green): `games/neon-rush-stages/src/stageProgress.test.ts`, `games/neon-rush-stages/src/hudLayout.test.ts`

**Implementation**
The bar's numbers and notches come from the tested `barState()` (`ticks`, `phase`, `frac`); this task only draws them.
- In `updateGoal`, when `b.mode === 'boss'`: portrait bar `bw = 300, bh = 12`; landscape `bw = 440, bh = 18`; draw `b.ticks` as 3 px wide dark (`0x1a1033`) vertical notches at `x + bw * tick` over the bar; tint the part of the bar belonging to the current phase brighter (`phase` 0..2 -> `0xff5a7a`, `0xff7a4d`, `0xffe14d`, the boss "heats up").
- Add the phase to the label: `{boss}  {n} s` stays; append ` ${'I'.repeat(phase + 1)}` (portrait) so players read the phase at a glance.
- Bar cache key must include the phase (`label|pct|phase`) so notches redraw on phase change.
- Keep ramp mode exactly as in Task 21. If the bigger boss bar collides with the mission strip or timer in portrait or landscape, move it to `anchors.goal.y + 8` and shrink to the ramp size; check both frames in the screenshot review.

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/stageProgress.test.ts games/neon-rush-stages/src/hudLayout.test.ts && npm run typecheck && npm run build:local`

Confirm:
- Screenshots (scratchpad only) in portrait 720x1280 and landscape 1920x1080 at: ramp 30 s, boss phase 1, phase 2, phase 3 (use `__dd.warp`): the bar never overlaps the timer, graze gauge, missions or pause button.
- Notches sit at 1/3 and 2/3; the bar drains smoothly; owner reviews the screenshots.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ boss bar with phase notches and heating colours" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 23: Boss art: Stormling on screen with eyes, mouth and entrance
**Exception Type:** Rendering-only (procedural Phaser Graphics; no unit test can judge "cute")
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/bossArt.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test (existing, must stay green): `games/neon-rush-stages/src/art.test.ts`, `games/neon-rush-stages/src/stages.test.ts`

**Implementation**
1. Create `bossArt.ts` (original art, all three bosses defined as data so Task 28 only tunes numbers):
```ts
// games/neon-rush-stages/src/bossArt.ts  (NEW) - original procedural bosses, Phaser Graphics only
import Phaser from 'phaser';
import type { BossId } from './bossScript.ts';

export interface BossLook {
  id: BossId;
  /** Body size in logical px (the field is 720 wide). */
  w: number;
  h: number;
  body: number;
  shade: number;
  eye: number;
  /** Extras drawn on the body texture. */
  crown: boolean;
  fin: boolean;
}

export const BOSS_LOOKS: Record<BossId, BossLook> = {
  stormling: { id: 'stormling', w: 260, h: 170, body: 0xa9b8e8, shade: 0x7d8fcf, eye: 0xffffff, crown: false, fin: false },
  gloomWhale: { id: 'gloomWhale', w: 420, h: 190, body: 0x9b7fe0, shade: 0x6f58b8, eye: 0xe8dcff, crown: false, fin: true },
  thunderTitan: { id: 'thunderTitan', w: 330, h: 230, body: 0x4b5a8f, shade: 0x2c3763, eye: 0xffe14d, crown: true, fin: false },
};

export const BOSS_Y = 150;
const OUTLINE = 0xffffff;

/** Generates (once) the static cloud body texture for a boss; returns its key. */
export function ensureBossTexture(scene: Phaser.Scene, look: BossLook): string {
  const key = `dd-boss-${look.id}`;
  if (scene.textures.exists(key)) return key;
  const pad = 12;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const W = look.w + pad * 2;
  const H = look.h + pad * 2 + (look.crown ? 60 : 0);
  const top = look.crown ? 60 : 0;
  const cx = W / 2;
  const cy = top + pad + look.h / 2;
  g.lineStyle(5, OUTLINE, 0.9);
  const lobes: Array<[number, number, number, number]> = [
    [0, 0.12, 0.62, 0.62], [-0.32, 0.18, 0.38, 0.42], [0.32, 0.18, 0.38, 0.42], [-0.18, -0.2, 0.34, 0.4], [0.2, -0.22, 0.36, 0.42],
  ];
  for (const [dx, dy, rw, rh] of lobes) {
    g.fillStyle(look.shade, 1).fillEllipse(cx + dx * look.w, cy + dy * look.h + 8, rw * look.w, rh * look.h);
  }
  for (const [dx, dy, rw, rh] of lobes) {
    g.fillStyle(look.body, 1).fillEllipse(cx + dx * look.w, cy + dy * look.h, rw * look.w, rh * look.h);
    g.strokeEllipse(cx + dx * look.w, cy + dy * look.h, rw * look.w, rh * look.h);
  }
  g.fillStyle(look.body, 1).fillEllipse(cx, cy, look.w * 0.78, look.h * 0.7); // hide inner strokes
  if (look.fin) g.fillStyle(look.shade, 1).fillTriangle(cx + look.w * 0.42, cy - 10, cx + look.w * 0.66, cy - 56, cx + look.w * 0.62, cy + 24);
  if (look.crown) {
    g.fillStyle(0xffe14d, 1);
    for (let i = -2; i <= 2; i++) g.fillTriangle(cx + i * 46 - 18, top + pad + 6, cx + i * 46 + 18, top + pad + 6, cx + i * 46, top - 40 + (i % 2 === 0 ? 0 : 18));
  }
  g.generateTexture(key, W, H);
  g.destroy();
  return key;
}

/** Boss on screen: body image + eyes that follow the plane + a mouth that opens before an attack. */
export class BossView {
  private readonly body: Phaser.GameObjects.Image;
  private readonly face: Phaser.GameObjects.Graphics;
  private t = 0;
  private flashUntil = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly look: BossLook, private readonly x: number) {
    const key = ensureBossTexture(scene, look);
    this.body = scene.add.image(x, -200, key).setDepth(3);
    this.face = scene.add.graphics().setDepth(3);
    scene.tweens.add({ targets: this.body, y: BOSS_Y, duration: 900, ease: 'Back.Out' });
  }

  flash(): void { this.flashUntil = this.t + 0.35; }

  /** `mouthOpen`: a wave spawns within 0.35 s. `lookX`: the plane's x. */
  update(dt: number, lookX: number, mouthOpen: boolean): void {
    this.t += dt;
    const bob = Math.sin(this.t * 1.6) * 6;
    const y = this.body.y + (this.body.y === BOSS_Y ? bob : 0);
    this.body.setTint(this.flashUntil > this.t ? 0xffffff : 0xffffff).setAlpha(this.flashUntil > this.t ? 0.75 : 1);
    const g = this.face.clear();
    const ex = Math.max(-1, Math.min(1, (lookX - this.x) / 360)) * 6;
    const blink = Math.sin(this.t * 0.9) > 0.985 ? 0.15 : 1;
    for (const s of [-1, 1]) {
      const px = this.x + s * this.look.w * 0.17;
      const py = y - this.look.h * 0.05;
      g.fillStyle(this.look.eye, 1).fillEllipse(px, py, 46, 52 * blink);
      g.fillStyle(0x1a1033, 1).fillCircle(px + ex, py + 4, 11 * blink + 1);
    }
    const my = y + this.look.h * 0.2;
    g.fillStyle(0x1a1033, 1);
    if (mouthOpen) g.fillEllipse(this.x, my + 8, 58, 40);
    else g.fillEllipse(this.x, my, 44, 8);
  }

  /** Win: the boss pops into the caller's burst effect and disappears. */
  defeat(burst: (x: number, y: number) => void): void {
    burst(this.x, this.body.y);
    this.scene.tweens.add({ targets: [this.body, this.face], alpha: 0, scale: 1.3, duration: 500, onComplete: () => this.destroy() });
  }

  destroy(): void { this.body.destroy(); this.face.destroy(); }
}
```
2. `PlayScene.ts`:
```ts
import { BOSS_LOOKS, BossView } from './bossArt.ts';
  private boss: BossView | null = null;
```
- `create()`: `this.boss = null;`; the pause/restart block destroys it (`this.boss?.destroy(); this.boss = null;` where the other per-run objects are reset).
- `updateStage()`: when `p.kind === 'boss' && !this.bossSeen`, also `this.boss = new BossView(this, BOSS_LOOKS[this.stage.boss.id], W / 2);`; when the phase changes call `this.boss?.flash()`.
- `update()` (after `updateBlocks`): `if (this.boss) { const open = this.pending.some((p) => p.at >= this.t && p.at - this.t < 0.35); this.boss.update(dt, this.player.x, open); }`
- `winStage()`: `this.boss?.defeat((x, y) => { this.fx.burst(x, y, { color: 0xffe14d, count: 40, speed: 520, lifespanMs: 700 }); this.fx.burst(x, y, { color: 0x3ff0ff, count: 24, speed: 380, lifespanMs: 600 }); }); this.boss = null;`
- Depth: body/face depth 3 (above the background -90..-80, below chevrons 4 and blocks 5). `Back.Out` entrance 0.9 s; if the boss body overlaps the HUD goal bar in landscape, set `BOSS_Y` per frame mode (`this.frame.mode === 'landscape' ? 130 : 150`).
- Revive/death: the boss stays on screen during the results overlay (the scene is paused behind it).

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/art.test.ts games/neon-rush-stages/src/stages.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots (scratchpad) at boss start, mid-fight with an open mouth, and the win burst, portrait and landscape: Stormling reads as a cute-angry storm cloud, eyes follow the plane, mouth opens just before a wave, nothing overlaps the HUD; owner reviews.
- e2e (stage 1 clear flow, god mode) passes with the boss created and destroyed; no console errors.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ Stormling boss drawn with Phaser Graphics, with eyes, mouth and entrance" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 24: Banners (stage, boss, phase, clear) and win/phase effects
**Exception Type:** Rendering-only (Phaser text banners and fx)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (`buildHud` ~633-655 banner objects, `update`, `hudReport` ~505-530)
- Test (existing, must stay green): `games/neon-rush-stages/src/stageBanners.test.ts`, `games/neon-rush-stages/src/toastSlot.test.ts`

**Implementation**
When each banner shows is decided and tested by `bannerAt()` (stage 2 s, boss 2 s, phase 1.2 s, clear 2 s; disjoint from every rush warning). This task draws them with the same style as the existing banners.
- In `buildHud` add `this.stageBannerText = this.add.text(W / 2, BANNER_Y, '', { ...this.textStyleFor('field', 84, theme.accent), strokeThickness: 10 }).setOrigin(0.5).setDepth(100).setVisible(false);` and register it in `hudReport` (`add('stage', this.stageBannerText, true)`) so the HUD tests see it. The existing `graceBanner` keeps showing the stage banner text set in Task 21 (`bannerAt` `stage` window = its 2 s window), so the new object handles only boss / phase / clear.
- In `update()` after `updateStage()`: 
```ts
    const b = bannerAt(this.stage, this.t);
    const text = !b || b.kind === 'stage' ? '' : b.kind === 'boss'
      ? this.kit.t('bossBanner').replace('{boss}', this.kit.t('boss.' + this.stage.boss.id))
      : b.kind === 'phase' ? this.kit.t('bossPhase').replace('{n}', String(b.phase + 1)) : this.kit.t('stageClear');
    this.stageBannerText.setVisible(text !== '' && !this.paused);
    if (text) { this.setBannerText(this.stageBannerText, text); this.pulseBanner(this.stageBannerText); }
```
  (`import { bannerAt } from './stageBanners.ts';`). The clear banner window starts at the stage end clock; `winStage()` fires on that same frame, so the banner and the 2 s delay line up. Hide it in `die()` with the other banners.
- Phase change: reuse `this.fx.flash(0xffffff, 80)` (inside `inPanel` in landscape) and the existing `rush` sfx already played in Task 21.
- Win: `kit.audio.sfx('medal')` (already) plus the confetti burst in `winStage` from Task 23.

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/stageBanners.test.ts games/neon-rush-stages/src/hudLayout.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots at: stage start, boss entry, phase 2, phase 3, clear, in portrait and landscape: banners are centred, legible, never overlap RUSH / OVERDRIVE banners (stage 2 at clock 117-120 and stage 3 at clock 207-210 are the tight spots).
- e2e still passes; HUD report test hooks list the new banner.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ stage, boss, phase and clear banners" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 24b: Boss throws the attacks (owner addition after the stage 1 playtest, visual only)
**Exception Type:** Pure helpers test-first (`bossThrow.ts`) + rendering-only wiring (PlayScene, bossArt)
**User Approval:** Owner request 2026-12-06 ("I never saw the boss; make me feel the clouds/attacks are thrown by the boss").
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/bossThrow.ts`, `games/neon-rush-stages/src/bossThrow.test.ts`
- Modify: `games/neon-rush-stages/src/bossArt.ts`, `games/neon-rush-stages/src/PlayScene.ts`
- Must NOT change: `schedule.ts`, `waves.ts`, `bossScript.ts`, `fairness.ts`, `stages.ts` logic (no spawn position, time, speed or hitbox changes).

**Implementation**
1. Pure helpers (RED then GREEN): `leanOffset(bossX, targetX, maxLean, bounds?)` (eased lean target, clamped, optionally kept on screen), `trailProgress(now, spawnAt, lead)` in [0,1], `lurkAlpha/lurkScale/lurkPeek(rampProgress, localT)` (monotonic, 0 in the first 3 s of a stage), `nextCue(items, now, lead, out)` (one cue per wave: the wave's block nearest the wave's centre), `releasePulse(since)` (recoil + squash), `entranceY(t, dur, from, to)`.
2. Throw cue: while a wave is within 0.35 s of spawning the boss leans toward its cue column and opens its mouth; at release it recoils and squashes; a glowing streak flies from the mouth to the block's entry point and ends exactly at spawn time, where a small puff shows. Telegraph chevrons are unchanged. Depth: boss 3, trail 3.5, chevrons 4, blocks 5, puff 6.
3. Lurk: during the ramp a dim silhouette peeks at the top edge; size, alpha and peek depth grow with the "Boss in N s" fill; none in the first 3 s; hidden when the boss enters.
4. `prefers-reduced-motion`: no lean, bob, squash or streak (mouth and puff only). No per-frame allocations (slot arrays and one reused cue object).

**Verification**
`npx vitest run games/neon-rush-stages/src/bossThrow.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`; screenshots (scratchpad) of lurk, entrance and a throw with the trail in portrait and landscape.

**COMMIT**
`git add games/neon-rush-stages/src/bossThrow.ts games/neon-rush-stages/src/bossThrow.test.ts games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/PlayScene.ts docs/plans/2026-12-02-neon-rush-stages-boss.md && git commit -m "feat(neon-rush-stages): ✨ boss throws the attacks: lean, trail, puff and a lurking boss during the ramp" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

### Phase 4: Stages 2 and 3 (swaying clouds, thunder columns, looks, Gloom Whale, Thunder Titan, music)

Goal of the phase: all three stages are playable end to end with their own clouds, look, boss art and music, and verified at nightly strength by a fresh agent. Re-uses the zone content of the superseded plan (tint, banner, drifting clouds, thunder columns, music lift) as stage content.

#### Task 25: Swaying clouds and thunder columns in the scene (E2E-driven)
**Goal:** Prove stage 2 shows swaying clouds that are drawn exactly where they are hit-tested, and stage 3 also spawns thunder columns, through the real game.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/playArt.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts`

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
const stage = (sel: number) => JSON.stringify({ v: 1, unlocked: 3, selected: sel, medals: { 1: 3, 2: 3 }, fails: {} });

test('stage 2 has swaying clouds drawn where they are hit-tested; stage 3 adds thunder columns', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: stage(2) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().drifting > 0, undefined, { timeout: 20_000 });
  expect((await stats(page)).bolts).toBe(0);
  expect(await page.evaluate(() => (window as unknown as NW).__dd!.driftSync())).toBe(true);
  expect(errors).toEqual([]);
});

test('stage 3 spawns thunder columns', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: stage(3) }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 3);
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bolts > 0, undefined, { timeout: 25_000 });
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior per test
- Real game, no mocks; hooks exist only under `__GK_TEST_HOOKS__`

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g 'stage 2 has|stage 3 spawns'`

Confirm:
- Test fails (not errors)
- Failure message is expected: timeouts waiting for `stats().drifting > 0` / `stats().bolts > 0` (the scene ignores `drift`/`bolt`; `stats().drifting` is undefined)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
**1. `src/playArt.ts`** - thunder column texture (same bucket/padding rules as `blockTexture`, line 43):
```ts
/** Thunder column: narrow tall dark storm column with a jagged yellow lightning core. */
export function boltTexture(scene: Phaser.Scene, w: number, h: number): { key: string; bodyW: number } {
  const key = `dd-bolt-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const g = gfx(scene);
    const P = BLOCK_PAD;
    g.fillStyle(0x2c3763, 1).fillRoundedRect(P, P, w, h, 14);
    g.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(P, P, w, h, 14);
    const cx = P + w / 2;
    const pts = [cx - 6, P + 6, cx + 8, P + h * 0.32, cx - 3, P + h * 0.34, cx + 9, P + h * 0.62, cx - 5, P + h * 0.64, cx + 2, P + h - 6];
    g.lineStyle(7, 0xffe14d, 1).beginPath().moveTo(pts[0]!, pts[1]!);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
    g.strokePath();
    g.generateTexture(key, w + P * 2, h + P * 2);
    g.destroy();
  }
  return { key, bodyW: w };
}
```
**2. `src/PlayScene.ts`:**
```ts
import type { Drift } from './waves.ts';
// Pending (line 60): add   drift?: Drift; bolt?: boolean;
// Block (line 79):   add   baseX: number; age: number; drift?: Drift; bolt?: boolean;
// makeBlock(): add `baseX: 0, age: 0` to the object literal.

// schedule() (line 842): carry the fields
      this.pending.push({
        at: sp.at, x: sp.x, w: sp.w, h: sp.h, speedMul: sp.speedMul, rush: isRush(sp.at) || sp.at >= OVERDRIVE_T, chev: null,
        ...(sp.drift ? { drift: sp.drift } : {}), ...(sp.bolt ? { bolt: true } : {}),
      });

// acquireChev(): thunder columns get a yellow warning
    c.img.setTint(p.aimed ? this.kit.theme.danger : p.bolt ? 0xffe14d : p.rush ? BLOCK_ORANGE : 0xffffff);

// spawnBlock(): texture + fields
    const tex =
      this.ghostMode !== 'none'
        ? edibleBlockTexture(this, p.w, p.h, this.ghostMode === 'white')
        : p.bolt ? boltTexture(this, p.w, p.h) : blockTexture(this, p.w, p.h, p.rush);
    // ... existing assignments ...
    b.baseX = p.x; b.age = late; b.drift = p.drift; b.bolt = p.bolt === true;

// syncGhostBlocks(): a bolt stays a bolt when Chomp ends
          ? (b.bolt ? boltTexture(this, b.w, b.h) : blockTexture(this, b.w, b.h, b.rush))

// updateBlocks(): sway BEFORE the hit test so collisions use the drawn position
      if (b.drift) {
        b.age += dt;
        b.x = Math.min(W - b.w / 2, Math.max(b.w / 2, b.baseX + b.drift.amp * Math.sin(2 * Math.PI * b.drift.hz * b.age + b.drift.phase)));
        b.img.x = b.x;
      }
```
(Clamping only shrinks the swept area, which the validator already over-covers. A swaying cloud starts at `baseX + amp*sin(phase)`, up to 70 px from its chevron: accepted and listed in Risks.)
**3. `__dd.stats()`**: add `drifting: this.blocks.filter((b) => b.active && b.drift).length, bolts: this.blocks.filter((b) => b.active && b.bolt).length,` and a hook `driftSync: () => this.blocks.filter((b) => b.active && b.drift).every((b) => Math.abs(b.img.x - b.x) < 0.5),`.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Screenshot (scratchpad): stage 2 clouds sway smoothly; stage 3 columns show a yellow chevron before arriving; Chomp turns columns into edible clouds.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Move the sway formula into a tiny pure `driftX(drift, baseX, age, w, W)` in `stageClouds.ts` only if a unit test for it is added first (optional; the formula is also covered by the e2e `driftSync`).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/playArt.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ swaying clouds and thunder columns in stages 2 and 3" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 26: Stage looks and deterministic lightning
**Goal:** Prove each stage has a distinct look (night none, dusk warm tint, storm dark tint with lightning) that never hides the clouds, and that lightning is a deterministic once-per-7-s flash.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/stageLook.ts`
- Test: `games/neon-rush-stages/src/stageLook.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { LIGHTNING_MAX, STAGE_LOOK, lightningAt, lookFor } from './stageLook.ts';
import { STAGES } from './stages.ts';

describe('stage looks', () => {
  it('every stage has a look; night is untinted, dusk is a warm tint, storm is dark and has lightning', () => {
    for (const s of STAGES) expect(lookFor(s)).toBeDefined();
    expect(STAGE_LOOK.night.tintAlpha).toBe(0);
    expect(STAGE_LOOK.dusk.tintAlpha).toBeGreaterThan(0);
    expect(STAGE_LOOK.storm.lightning).toBe(true);
    expect(STAGE_LOOK.dusk.lightning).toBe(false);
    for (const l of Object.values(STAGE_LOOK)) expect(l.tintAlpha).toBeLessThanOrEqual(0.4); // never hides the clouds
  });
  it('looks are distinct per stage', () => {
    expect(new Set(STAGES.map((s) => lookFor(s).tint)).size).toBe(STAGES.length);
  });
});

describe('lightningAt', () => {
  it('is deterministic, within 0..max, and flashes about once per 7 s slot', () => {
    let flashes = 0;
    let prev = 0;
    for (let t = 150; t < 150 + 70; t += 0.05) {
      const v = lightningAt(t);
      expect(v).toBe(lightningAt(t));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(LIGHTNING_MAX);
      if (v > 0 && prev === 0) flashes++;
      prev = v;
    }
    expect(flashes).toBeGreaterThanOrEqual(9);
    expect(flashes).toBeLessThanOrEqual(11);
  });
  it('is safe on NaN and negatives', () => {
    expect(lightningAt(Number.NaN)).toBe(0);
    expect(lightningAt(-3)).toBe(0);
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
- Failure message is expected: Failed to resolve import ./stageLook.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { hashRoll } from './stageClouds.ts';
import type { StageDef, StageLook } from './stages.ts';

export interface LookSpec {
  /** Full-field colour overlay and its resting alpha (night = none). */
  tint: number;
  tintAlpha: number;
  /** Stage has lightning flashes. */
  lightning: boolean;
}

export const STAGE_LOOK: Record<StageLook, LookSpec> = {
  night: { tint: 0x000000, tintAlpha: 0, lightning: false },
  dusk: { tint: 0xff7a4d, tintAlpha: 0.14, lightning: false },
  storm: { tint: 0x16306e, tintAlpha: 0.28, lightning: true },
};

export const lookFor = (s: StageDef): LookSpec => STAGE_LOOK[s.look];

const SLOT = 7;
const FLASH_LEN = 0.25;
export const LIGHTNING_MAX = 0.5;

/** White flash alpha at difficulty clock `t`: one short flash at a pseudo-random moment of every 7 s slot. Pure and deterministic. */
export function lightningAt(t: number): number {
  if (!(t >= 0)) return 0;
  const slot = Math.floor(t / SLOT);
  const start = slot * SLOT + 1 + hashRoll(slot, 7) * 4.5;
  const p = t - start;
  return p >= 0 && p < FLASH_LEN ? LIGHTNING_MAX * (1 - p / FLASH_LEN) : 0;
}
```

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts`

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
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts games/neon-rush-stages/src/stageClouds.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/stageLook.ts games/neon-rush-stages/src/stageLook.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage looks and deterministic lightning" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 27: Draw the stage look: tint overlay, fade-in, lightning flash
**Exception Type:** Rendering-only (Phaser rectangles)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/PlayScene.ts`
- Test (existing, must stay green): `games/neon-rush-stages/src/stageLook.test.ts`

**Implementation**
Values come from the tested `lookFor(stage)` and `lightningAt(t)`.
- `buildBackdrop()` (line ~385): add `this.lookTint = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0).setDepth(-70);` and `this.lookFlash = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff, 0).setDepth(-69);` (above the dots at -80, below chevrons and blocks).
- After the stage is known in `create()` (Task 21 block): `const look = lookFor(this.stage); this.lookTint.setFillStyle(look.tint, 1); this.tweens.add({ targets: this.lookTint, alpha: look.tintAlpha, duration: 1500 });` (fade in during the 2 s stage banner).
- `update()`: `if (lookFor(this.stage).lightning) this.lookFlash.setAlpha(lightningAt(this.t));` (plus a soft `this.kit.audio.sfx('click')` is NOT added: no new audio, lightning is silent).
- Reset both rectangles' alpha at run start (restart block near line 241).

**Verification**
Run: `npx vitest run games/neon-rush-stages/src/stageLook.test.ts && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots in portrait and landscape for stage 1 / 2 / 3: stage 2 is warm, stage 3 dark with a lightning flash; clouds, chevrons and the HUD stay readable (tint alpha <= 0.28).
- Flash never covers HUD text (flash rectangle is below depth 100).
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ stage tint fade-in and lightning flashes" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 28: Gloom Whale and Thunder Titan: sway, crown flash, tuning
**Exception Type:** Rendering-only (procedural art tuning)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/bossArt.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (only if the boss view needs the phase)

**Implementation**
The three looks already exist as data (Task 23). This task adds the per-boss personality and tunes the numbers by screenshot.
- `BossLook` gets `sway: number` (Stormling 0, Gloom Whale 38, Thunder Titan 0). In `BossView.update` offset the body and face x by `Math.sin(this.t * 0.9) * look.sway` (the whale drifts side to side).
- Thunder Titan: `update(dt, lookX, mouthOpen, phase)`; while `phase >= 1` draw two zig-zag lightning strokes from the crown every 0.8 s for 0.15 s (`g.lineStyle(5, 0xffe14d, 1)` polylines on the `face` graphics); phase 2 doubles the rate. Gloom Whale: half-closed eyes in phase 0 (eye height 0.5), wide open in phase 2.
- `PlayScene`: pass the current boss phase from `phaseAt` into `boss.update`.
- Tune `w`/`h` so a boss never covers the top HUD and never reaches below y = 260 (blocks spawn at y = -54 and are telegraphed by chevrons at y ~ 30, so the boss sits behind the chevron strip: check chevrons stay readable on top of the boss, depth 4 over 3).

**Verification**
Run: `npx vitest run games/neon-rush-stages && npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Screenshots of all three bosses (portrait + landscape) at entry and in phase 3: three clearly different silhouettes, original (no third-party art), chunky outline like the planes.
- Owner reviews.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/bossArt.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ Gloom Whale sways and Thunder Titan throws lightning" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 29: Boss music: Rush loop and full layers (E2E-driven)
**Goal:** Prove the boss fight switches the music to the existing Rush loop with all four layers (no new audio), through the real scene.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/PlayScene.ts` (`layerCount`, `musicMode`, `stats()`)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
test('the boss plays the Rush loop with all four music layers', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, {}, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  expect(await stats(page)).toMatchObject({ music: 'normal' }); // clock ~0 s: the normal loop
  await warp(page, 58); // clock 58: boss, clear of the 45 s rush
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().phase === 'boss');
  expect(await stats(page)).toMatchObject({ music: 'rush', layers: 4 });
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior
- Real game, no mocks

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g 'Rush loop'`

Confirm:
- Test fails (not errors)
- Failure message is expected: `stats().music` is undefined / `layers` is 3 at clock 58 (the scene only knows rush and Overdrive from the clock)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `PlayScene.ts`:
```ts
import { bannerAt, musicModeFor } from './stageBanners.ts';

  private inBoss(): boolean { return phaseAt(this.stage, this.t).kind === 'boss'; }

  private layerCount(): 1 | 2 | 3 | 4 {
    return this.chompTimer > 0 || isRush(this.t) || this.t >= OVERDRIVE_T || this.inBoss() ? 4 : layersFor(this.t);
  }

  private musicMode(): MusicMode {
    return musicModeFor({ chomping: this.chompTimer > 0, clock: this.t, inBoss: this.inBoss() });
  }
```
and add `music: this.musicMode(),` to `__dd.stats()`. (`musicModeFor` is the unit-tested rule from Task 11; it also treats surges like rushes.) Music tempo (`musicRate(clock)`) is unchanged: it follows the difficulty clock, so stage 2 and 3 start at a slightly higher tempo, which is the intended lift.

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Listening check (owner, in Task 40): the boss loop change is audible at the boss entry and in stage 2 at clock 120 (Overdrive loop).

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- No behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/PlayScene.ts && git commit -m "feat(neon-rush-stages): ✨ boss fights play the Rush loop with full layers" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 30: Independent verification of stages 1-3 at nightly strength
**Goal:** A fresh agent (never the author) proves Phases 1-4 are green at nightly strength and records the evidence.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none modified (report only; any fix goes back to the author as a new task).

**Procedure (dispatched by the commander to a fresh sonnet agent; the agent must not dispatch further):**
1. `npm run typecheck`
2. `PROPERTY_SEEDS=300 npm test` (includes `scheduleStage.test.ts`: 3 stages x 300 seeds of ramp + boss, the assist variants, and the < 5 % prune bound)
3. `npm run test:smoke`
4. Confirm `git diff --stat bc3a3a6 -- games/dodge-drop` is empty (dodge-drop untouched) and `npm run check:assets` prints `assets ok`.
5. Report pass/fail counts and the actual command output tails. A command blocked by a permission gate means STOP and report BLOCKED; never substitute reading files for running it (AGENTS.md).

**Verification / Confirm:**
- Every command exits 0; zero skipped property seeds; dodge-drop diff empty.
- If a seed fails, the report lists the seed and stage; the author adds that seed as a named regression test first (RED), then fixes the pattern or constant (GREEN).
- The commander records the result in the Progress log.

### Phase 5: Meta systems for stages (stage select, results, hooks, strings)

Goal of the phase: the redesigned medals / goals / missions / rank / rewards are visible and playable: title stage chips with lock and medal, results with stage headline, coins, "almost there" lines and a big Play again / Next stage button. Shop, upgrades, boosts, skins and rank keep working as copied.

#### Task 31: Almost-there hooks for stage results
**Goal:** Prove up to three hook lines are chosen from the stage outcome (stage unlocked, boss nearly beaten), the nearest upgrade/skin and active missions, only when close, ranked by closeness, stable on ties; and that the main button meets the touch minimums.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/src/almostThere.ts`
- Test: `games/neon-rush-stages/src/almostThere.test.ts`

**RED - Write Failing Test**
```ts
import { describe, expect, it } from 'vitest';
import { PLAY_AGAIN_SIZE, almostThere, hookLine } from './almostThere.ts';
import type { Mission } from './missions.ts';
import { STAGES, bossStartClock } from './stages.ts';

const s1 = STAGES[0]!;
const base = { stage: s1, outcome: 'fail' as const, clock: 10, unlockedNext: null, goal: null, balance: 0, missions: [] as Mission[] };

describe('almostThere', () => {
  it('a death late in the boss shows "N s to beat the boss", ranked by the share still missing', () => {
    const hooks = almostThere({ ...base, clock: bossStartClock(s1) + 25 });
    expect(hooks).toEqual([{ kind: 'boss', stage: 1, remainingSec: 5, frac: 5 / 30 }]);
  });
  it('hides the boss hook when the boss was far from beaten, or the death was in the ramp', () => {
    expect(almostThere({ ...base, clock: bossStartClock(s1) + 5 })).toEqual([]);
    expect(almostThere({ ...base, clock: 30 })).toEqual([]);
  });
  it('a clear that unlocks a stage always shows it first', () => {
    const hooks = almostThere({
      ...base, outcome: 'clear', clock: 85, unlockedNext: 2,
      goal: { kind: 'workshop', id: 'magnet', level: 1, cost: 40 }, balance: 38,
    });
    expect(hooks.map((h) => h.kind)).toEqual(['unlock', 'workshop']);
  });
  it('no boss hook after a clear, and none when nothing was unlocked', () => {
    expect(almostThere({ ...base, outcome: 'clear', clock: 85 })).toEqual([]);
  });
  it('shows an upgrade as stars-to-go, and as ready when affordable', () => {
    const near = almostThere({ ...base, goal: { kind: 'workshop', id: 'magnet', level: 1, cost: 40 }, balance: 28 });
    expect(near).toEqual([{ kind: 'workshop', id: 'magnet', need: 12, frac: 12 / 40 }]);
    const ready = almostThere({ ...base, goal: { kind: 'skin', id: 'orb', level: 0, cost: 60 }, balance: 70 });
    expect(ready).toEqual([{ kind: 'skin', id: 'orb', need: 0, frac: 0 }]);
    expect(almostThere({ ...base, goal: { kind: 'workshop', id: 'magnet', level: 1, cost: 100 }, balance: 10 })).toEqual([]);
  });
  it('shows an active mission by remaining count and skips finished ones', () => {
    const m: Mission[] = [{ id: 'bossReach', tier: 1, progress: 1 }, { id: 'runs', tier: 1, progress: 3 }];
    expect(almostThere({ ...base, missions: m })).toEqual([{ kind: 'mission', id: 'bossReach', remaining: 1, frac: 0.5 }]);
  });
  it('caps at three lines, closest first', () => {
    const hooks = almostThere({
      ...base, clock: bossStartClock(s1) + 27, goal: { kind: 'workshop', id: 'luck', level: 2, cost: 100 }, balance: 90,
      missions: [{ id: 'nearMiss', tier: 1, progress: 8 }, { id: 'starsTotal', tier: 1, progress: 4 }],
    });
    expect(hooks).toHaveLength(3);
    const fr = hooks.map((h) => h.frac);
    expect([...fr].sort((a, b) => a - b)).toEqual(fr);
    expect(hooks[0]!.kind).toBe('boss');
  });
  it('is safe on NaN and negative input', () => {
    expect(almostThere({ ...base, clock: Number.NaN, balance: -5 })).toEqual([]);
  });
});

describe('hookLine', () => {
  const t = (k: string): string => ({
    hookUnlock: 'Stage {n} unlocked!', hookBoss: '{n} s to beat {boss}', hookCoins: '{n} star coins to {name}',
    hookReady: '{name} is ready to buy', hookMission: '{label} - {n} to go',
  } as Record<string, string>)[k] ?? k;
  it('formats each kind', () => {
    expect(hookLine(t, { kind: 'unlock', stage: 2, frac: -1 }, '')).toBe('Stage 2 unlocked!');
    expect(hookLine(t, { kind: 'boss', stage: 1, remainingSec: 5, frac: 0.17 }, 'Stormling')).toBe('5 s to beat Stormling');
    expect(hookLine(t, { kind: 'workshop', id: 'magnet', need: 12, frac: 0.3 }, 'Magnet')).toBe('12 star coins to Magnet');
    expect(hookLine(t, { kind: 'skin', id: 'orb', need: 0, frac: 0 }, 'Bubble')).toBe('Bubble is ready to buy');
    expect(hookLine(t, { kind: 'mission', id: 'bossReach', remaining: 1, frac: 0.5 }, 'Reach a boss')).toBe('Reach a boss - 1 to go');
  });
});

describe('main results button', () => {
  it('meets touch-target minimums in both layouts', () => {
    expect(PLAY_AGAIN_SIZE.portrait.h).toBeGreaterThanOrEqual(88);
    expect(PLAY_AGAIN_SIZE.landscape.h).toBeGreaterThanOrEqual(72);
    expect(PLAY_AGAIN_SIZE.portrait.w).toBeGreaterThanOrEqual(320);
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: Failed to resolve import ./almostThere.ts (module missing)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
```ts
import { bossLength } from './bossScript.ts';
import { missionTarget, type Mission, type MissionId } from './missions.ts';
import type { Goal } from './settle.ts';
import { phaseAt, type StageDef } from './stages.ts';

export type Hook =
  | { kind: 'unlock'; stage: number; frac: number }
  | { kind: 'boss'; stage: number; remainingSec: number; frac: number }
  | { kind: 'workshop' | 'skin'; id: string; need: number; frac: number }
  | { kind: 'mission'; id: MissionId; remaining: number; frac: number };

export const MAX_HOOKS = 3;
/** A goal is a hook only when at most this share of its gap is still missing. */
export const CLOSE_FRAC = 0.5;
/** Main results button (Play again / Next stage): at least 88 px tall in portrait, 72 in landscape. */
export const PLAY_AGAIN_SIZE = { portrait: { w: 360, h: 88 }, landscape: { w: 320, h: 72 } } as const;

export interface HookInput {
  stage: StageDef;
  outcome: 'clear' | 'fail';
  /** Difficulty clock when the try ended. */
  clock: number;
  /** Stage number unlocked by this clear, or null. */
  unlockedNext: number | null;
  goal: Goal | null;
  /** Star-coin balance after this try. */
  balance: number;
  /** Active missions after `applyRun`. */
  missions: readonly Mission[];
}

const ORDER: Record<Hook['kind'], number> = { unlock: 0, boss: 1, mission: 2, workshop: 3, skin: 4 };

export function almostThere(i: HookInput): Hook[] {
  const out: Hook[] = [];
  if (i.outcome === 'clear' && i.unlockedNext !== null) out.push({ kind: 'unlock', stage: i.unlockedNext, frac: -1 });
  if (i.outcome === 'fail') {
    const p = phaseAt(i.stage, Number.isFinite(i.clock) ? i.clock : 0);
    if (p.kind === 'boss') {
      const frac = p.remaining / bossLength(i.stage.boss);
      if (frac <= CLOSE_FRAC) out.push({ kind: 'boss', stage: i.stage.n, remainingSec: Math.ceil(p.remaining), frac });
    }
  }
  if (i.goal && Number.isFinite(i.balance)) {
    const need = Math.max(0, i.goal.cost - Math.max(0, i.balance));
    const frac = need / i.goal.cost;
    if (frac <= CLOSE_FRAC) out.push({ kind: i.goal.kind, id: i.goal.id, need, frac });
  }
  for (const m of i.missions) {
    const target = missionTarget(m);
    const remaining = target - Math.floor(m.progress);
    if (remaining <= 0) continue;
    const frac = remaining / target;
    if (frac <= CLOSE_FRAC) out.push({ kind: 'mission', id: m.id, remaining, frac });
  }
  return out
    .map((h, idx) => ({ h, idx }))
    .sort((a, b) => a.h.frac - b.h.frac || ORDER[a.h.kind] - ORDER[b.h.kind] || a.idx - b.idx)
    .slice(0, MAX_HOOKS)
    .map((x) => x.h);
}

export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ''));
}

/** `name` is the resolved display name: boss, stage, upgrade, skin, or mission label. */
export function hookLine(t: (key: string) => string, h: Hook, name: string): string {
  switch (h.kind) {
    case 'unlock': return fill(t('hookUnlock'), { n: h.stage });
    case 'boss': return fill(t('hookBoss'), { n: h.remainingSec, boss: name });
    case 'mission': return fill(t('hookMission'), { label: name, n: h.remaining });
    default: return h.need <= 0 ? fill(t('hookReady'), { name }) : fill(t('hookCoins'), { n: h.need, name });
  }
}
```
This is the superseded plan's Task 6 idea re-targeted: the "next medal in N s" hook became "N s to beat the boss" and "Stage N unlocked!".

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Export `fill` for `results.ts` to share (remove its private copy in Task 34).

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/almostThere.test.ts games/neon-rush-stages/src/missions.test.ts games/neon-rush-stages/src/settle.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/almostThere.ts games/neon-rush-stages/src/almostThere.test.ts && git commit -m "feat(neon-rush-stages): ✨ almost-there hooks for stage results" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 32: Stage select, results and hook strings in both languages
**Goal:** Prove every Phase-5 string exists in en and zh-TW and that all hook lines format through the real i18n without leftover braces.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/strings.ts`
- Create: `games/neon-rush-stages/src/stringsMeta.test.ts`

**RED - Write Failing Test**
```ts
// games/neon-rush-stages/src/stringsMeta.test.ts
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../../packages/game-kit/src/i18n.ts';
import { hookLine, type Hook } from './almostThere.ts';
import { strings } from './strings.ts';

const KEYS = [
  'stageChip', 'stageLocked', 'playAgain', 'nextStage', 'replayStage', 'allClear', 'firstClear', 'stageCoins',
  'hookUnlock', 'hookBoss', 'hookCoins', 'hookReady', 'hookMission', 'medal.bronze', 'medal.silver', 'medal.gold',
];

describe('stage select and results strings', () => {
  it('every key exists in en and zh-TW', () => {
    for (const loc of ['en', 'zh-TW']) for (const k of KEYS) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
  });
  it('hook lines format cleanly in both languages', () => {
    const hooks: Array<[Hook, string]> = [
      [{ kind: 'unlock', stage: 2, frac: -1 }, ''],
      [{ kind: 'boss', stage: 1, remainingSec: 5, frac: 0.17 }, 'Stormling'],
      [{ kind: 'workshop', id: 'magnet', need: 12, frac: 0.3 }, 'Magnet'],
      [{ kind: 'skin', id: 'orb', need: 0, frac: 0 }, 'Bubble'],
      [{ kind: 'mission', id: 'bossReach', remaining: 1, frac: 0.5 }, 'Reach a boss 2 times'],
    ];
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      for (const [h, name] of hooks) expect(hookLine(t, h, name), `${loc} ${h.kind}`).not.toMatch(/[{}]/);
    }
    expect(hookLine(createI18n(strings, 'en'), { kind: 'unlock', stage: 2, frac: -1 }, '')).toBe('Stage 2 unlocked!');
  });
  it('the locked-chip toast names the previous stage', () => {
    expect(createI18n(strings, 'en')('stageLocked').replace('{n}', '2')).toBe("Beat Stage 2's boss to unlock");
  });
});
```

**Requirements:**
- One behavior
- Clear name
- Real code (no mocks unless unavoidable)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/neon-rush-stages/src/stringsMeta.test.ts`

Confirm:
- Test fails (not errors)
- Failure message is expected: `en stageChip` is undefined (keys not added yet)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `strings.ts` add to `en:`
```ts
    stageChip: 'Stage {n}',
    stageLocked: "Beat Stage {n}'s boss to unlock",
    playAgain: 'Play again',
    nextStage: 'Next stage',
    replayStage: 'Replay stage {n}',
    allClear: 'All stages clear!',
    firstClear: 'First clear!',
    stageCoins: 'Stage clear +{n}',
    hookUnlock: 'Stage {n} unlocked!',
    hookBoss: '{n} s to beat {boss}',
    hookCoins: '{n} star coins to {name}',
    hookReady: '{name} is ready to buy',
    hookMission: '{label} - {n} to go',
```
and to `'zh-TW':`
```ts
    stageChip: '第 {n} 關',
    stageLocked: '打敗第 {n} 關的首領來解鎖',
    playAgain: '再玩一次',
    nextStage: '下一關',
    replayStage: '重玩第 {n} 關',
    allClear: '全部過關！',
    firstClear: '首次過關！',
    stageCoins: '過關獎勵 +{n}',
    hookUnlock: '第 {n} 關解鎖了！',
    hookBoss: '再 {n} 秒就打敗{boss}',
    hookCoins: '再 {n} 星幣可買{name}',
    hookReady: '{name} 可以買了',
    hookMission: '{label} - 還差 {n}',
```
(`playAgain` may already exist from the copy; keep one definition. `medal.bronze|silver|gold` already exist.)

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/neon-rush-stages/src/stringsMeta.test.ts games/neon-rush-stages/src/strings.test.ts games/neon-rush-stages/src/stringsStages.test.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Group under `// stage select and results`.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/neon-rush-stages/src/stringsMeta.test.ts games/neon-rush-stages/src/strings.test.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src/strings.ts games/neon-rush-stages/src/stringsMeta.test.ts && git commit -m "feat(neon-rush-stages): ✨ stage select, results and hook strings (en + zh-TW)" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 33: Title stage chips with lock and medal (E2E-driven)
**Goal:** Prove the title shows one chip per stage with lock and best medal, a locked chip cannot be selected, an unlocked one can and persists, tapping a chip never starts a run, and empty space starts the selected stage.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/titleExtras.ts`

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts` (title chips are exposed to tests through the existing `__ddTitle` hook object):
```ts
type Chip = { n: number; x: number; y: number; locked: boolean; medal: number };
const chips = (page: Page) => page.evaluate(() => (window as unknown as { __ddTitle: { chips: Chip[]; selected: number } }).__ddTitle);
const clickGame = async (page: Page, gx: number, gy: number) => {
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + (gx / 720) * box.width, box.y + (gy / 1280) * box.height);
};

test('title stage chips: locked stage cannot be picked, unlocked can, tapping a chip never starts the run', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { stages: JSON.stringify({ v: 1, unlocked: 2, selected: 1, medals: { 1: 2 }, fails: {} }) });
  await openTitle(page);
  await page.waitForFunction(() => (window as unknown as { __ddTitle?: { chips?: unknown[] } }).__ddTitle?.chips?.length === 3);
  let t = await chips(page);
  expect(t.chips.map((c) => c.locked)).toEqual([false, false, true]);
  expect(t.chips[0]!.medal).toBe(2);
  expect(t.selected).toBe(1);
  await clickGame(page, t.chips[2]!.x, t.chips[2]!.y); // locked: nothing changes, no run starts
  await page.waitForTimeout(300);
  expect((await chips(page)).selected).toBe(1);
  expect(await page.evaluate(() => (window as unknown as NW).__gk!.state)).not.toBe('playing');
  await clickGame(page, t.chips[1]!.x, t.chips[1]!.y); // stage 2: selects it, still no run
  await expect.poll(async () => JSON.parse((await ls(page, 'stages')) ?? '{}').selected).toBe(2);
  expect(await page.evaluate(() => (window as unknown as NW).__gk!.state)).not.toBe('playing');
  const { box } = await openTitleBox(page);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.2); // empty space starts the selected stage
  await page.waitForFunction(() => (window as unknown as NW).__gk!.state === 'playing');
  expect((await stats(page)).stage).toBe(2);
  expect(errors).toEqual([]);
});
```
with the helper `const openTitleBox = async (page: Page) => ({ box: (await page.locator('canvas').boundingBox())! });` next to `clickGame`.

**Requirements:**
- One behavior
- Real game, no mocks

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g 'title stage chips'`

Confirm:
- Test fails (not errors)
- Failure message is expected: timeout waiting for `__ddTitle.chips.length === 3` (no stage chips yet)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `titleExtras.ts` (Task 20 removed the start chips; the `drawLock` helper is still at the bottom of the file):
```ts
import { MEDALS_COLOR, STAGES } from './stages.ts';          // MEDALS_COLOR is defined below in this file instead if you prefer
import { defaultStageSave, sanitizeStageSave, type StageSave } from './stageSave.ts';

const MEDAL_COLORS = [0x000000, 0xd08a4a, 0xd8e0ff, 0xffe14d]; // none, bronze, silver, gold

// state (next to `missions`, `coins`):
  let stages: StageSave = defaultStageSave();

// render(): where the "Start chips" block was (portrait: one row of 3 under the boost strip; landscape: left-column grid)
    const chipCx = (i: number): number => (land ? leftCx + (i % 2 === 0 ? -106 : 106) : ctx.width / 2 + (i - 1) * 190);
    const chipCy = (i: number): number => (land ? ctx.extrasTop + 76 + 3 * 72 + 56 + Math.floor(i / 2) * 76 : ctx.below + 24);
    STAGES.forEach((st, i) => {
      const locked = st.n > stages.unlocked;
      const sel = !locked && stages.selected === st.n;
      const medal = stages.medals[st.n] ?? 0;
      const btn = addButton(scene, chipCx(i), chipCy(i), kit.t('stageChip').replace('{n}', String(st.n)), {
        width: land ? 204 : 170, height: land ? 62 : 46, fontSize: fs(21),
        fill: sel ? theme.accent : locked ? theme.muted : theme.primary,
        textColor: sel ? 0x1a1033 : 0xffffff, strokeThickness: sel ? 0 : 4,
        onClick: () => {
          if (locked) { toast(kit.t('stageLocked').replace('{n}', String(st.n - 1))); return; }
          if (stages.selected === st.n) return;
          stages = { ...stages, selected: st.n };
          const v = stages;
          persist(() => kit.save.setJSON('stages', v));
          render();
        },
      });
      if (locked) { btn.setAlpha(0.4); objs.push(drawLock(scene, chipCx(i) + (land ? 86 : 70), chipCy(i) - (land ? 20 : 14))); }
      // medal pip (bronze / silver / gold) under the chip: a drawn circle, no emoji or font dependency
      if (medal > 0) objs.push(scene.add.circle(chipCx(i), chipCy(i) + (land ? 40 : 32), 7, MEDAL_COLORS[medal]!).setStrokeStyle(2, 0xffffff));
      objs.push(btn);
    });

// the `__ddTitle` test hook block (line ~139): add
      chips: STAGES.map((st, i) => ({ n: st.n, x: chipCx(i), y: chipCy(i), locked: st.n > stages.unlocked, medal: stages.medals[st.n] ?? 0 })),
      selected: stages.selected,
```
In `load()` read `kit.save.getJSON('stages', null)` (replacing the removed `medals`/`startTier` reads), return `stages: sanitizeStageSave(raw)`, and in the `void load(kit).then(...)` assign `stages = s.stages;` and persist it once when the saved value differs (`JSON.stringify(raw) !== JSON.stringify(stages)`), like missions do. Remove the `MEDALS_COLOR` import line above (it is only a reminder that the colours live in this file).
Layout: the title's tap-anywhere start must ignore chip taps (`addButton` already marks the tap, same mechanism as the old chips).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- Screenshots (scratchpad) of the title in portrait 720x1280, landscape 1920x1080 and 800x450: chips do not overlap the boost strip, plane, missions or Shop button.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Delete the `MEDALS_COLOR` import placeholder if it slipped in; no behavior change.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/titleExtras.ts && git commit -m "feat(neon-rush-stages): ✨ title stage chips with lock, medal and persisted selection" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 34: Results: stage headline, clear coins, hooks, Next stage / Play again (E2E-driven)
**Goal:** Prove the results after a clear offer Next stage as the main button with an unlock hook and a Replay option, that Space retries the newly selected stage, and that a death near the end of the boss shows the boss hook with Play again.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `e2e/neon-rush-stages.spec.ts`
- Modify: `games/neon-rush-stages/src/results.ts`
- Modify: `games/neon-rush-stages/src/missionLabel.ts` and `missionLabel.test.ts` (`missionText`)

**RED - Write Failing Test**
Append to `e2e/neon-rush-stages.spec.ts`:
```ts
test('results after a clear: stage coins, unlock hook, Next stage is the main button; Replay re-selects the cleared stage', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, { coins: '0' }, true);
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await warp(page, 100); // past the whole stage (ramp 55 + boss 30)
  await waitOver(page);
  const r = await results(page);
  expect(r.primary).toBe('next');
  expect(r.hooks[0]).toMatchObject({ kind: 'unlock', stage: 2 });
  expect(r.hooks.length).toBeLessThanOrEqual(3);
  expect(r.buttons.replay).toBeDefined();
  await page.waitForTimeout(600);
  await page.keyboard.press('Space'); // retry = the selected stage = the next one
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 2);
  expect(errors).toEqual([]);
});

test('results after a death near the end of the boss show "N s to beat the boss"', async ({ page }) => {
  const errors = watch(page);
  await skipOnboarding(page, SLUG);
  await seed(page, {});
  await startRun(page);
  await page.waitForFunction(() => (window as unknown as NW).__dd?.stats?.().stage === 1);
  await page.evaluate(() => { (window as unknown as NW).__dd!.god = true; (window as unknown as NW).__dd!.warp(82); });
  await page.waitForFunction(() => (window as unknown as NW).__dd!.stats().bossPhase === 2);
  await page.evaluate(() => (window as unknown as NW).__dd!.kill());
  await waitOver(page);
  const r = await results(page);
  expect(r.outcome).toBe('fail');
  expect(r.primary).toBe('retry');
  expect(r.hooks.find((h: { kind: string }) => h.kind === 'boss')).toMatchObject({ kind: 'boss', stage: 1 });
  expect(errors).toEqual([]);
});
```

**Requirements:**
- One behavior per test
- Real game, no mocks

**Verify RED - Watch It Fail**
Run: `npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts -g 'results after'`

Confirm:
- Test fails (not errors)
- Failure message is expected: `r.primary` is undefined (the results hook has no `primary`/`hooks` yet)
- Fails because feature missing (not typos)

**Test passes?** You're testing existing behavior. Fix test.

**Test errors?** Fix error, re-run until it fails correctly.

**GREEN - Minimal Code**
In `results.ts` (data flow from Task 20 stays; this task adds the hook lines and the main button):
```ts
import { PLAY_AGAIN_SIZE, almostThere, fill, hookLine, type Hook } from './almostThere.ts';
import { stageByNumber } from './stages.ts';
// delete the private `fill` copy at the top of the file (now imported)

// after settleRun, inside the Promise.then:
    const stage = stageByNumber(run.stage);
    const hooks = almostThere({
      stage, outcome: run.outcome, clock: run.clock, unlockedNext: settled.stages.unlockedNext,
      goal: settled.goal, balance: settled.coinsAfter, missions: settled.missions.state.active,
    });
    const primary: 'next' | 'retry' = run.outcome === 'clear' && settled.stages.save.selected !== run.stage ? 'next' : 'retry';
    const allClear = run.outcome === 'clear' && settled.stages.save.selected === run.stage;
```
- `__dd.results` hook additions: `hooks: hooks.map((h) => ({ ...h })), primary, buttons: {}` (the `buttons` object is filled with the logical position of each button as it is created, e.g. `buttons.replay = { x: cx, y }`).
- Hook names: `unlock` -> `''`; `boss` -> `kit.t('boss.' + stage.boss.id)`; `workshop` -> `kit.t('upgrade.' + id)`; `skin` -> `kit.t('skin.' + id)`; `mission` -> `missionText(kit.t('mission.' + id), mission)` where `missionText` is the label without the `n/t` suffix: export `missionText` from `missionLabel.ts` (it reuses `parts`) with one added test in `missionLabel.test.ts` (`missionText('Reach a boss {t} times', {id:'bossReach',tier:1,progress:0}, 0)` -> `'Reach a boss 2 times'`; write that test first and watch it fail).
- Layout (portrait, 1280 high, `top` = 640): headline 660; "First clear! +N" / `stageCoins` line when `stageCoins > 0` at `top + 56` (accent, 26 px); hook lines at `top + 96 + 34*i` (26 px bold, first line `theme.accent`); the existing coin bar moves to `top + 220`; x2 button `top + 290`; boost bar `0.745 H` (954); main button at `0.82 H` (the slot of the kit hint; Task 19 hides the hint) via
```ts
      const size = PLAY_AGAIN_SIZE[land ? 'landscape' : 'portrait'];
      const label = kit.t(allClear ? 'allClear' : primary === 'next' ? 'nextStage' : 'playAgain');
      const main = addButton(scene, cx, mainY, label, { width: size.w, height: size.h, fill: theme.accent, textColor: 0x1a1033, fontSize: 36, onClick: () => { void chain.then(() => kit.retry()); } });
      scene.tweens.add({ targets: main, scale: 1.04, duration: 600, yoyo: true, repeat: -1 });
```
  `Replay stage N` (clear only, `primary === 'next'`): a small muted `addButton` (width 240, height 56, font 24) below the main button at `0.875 H`; its `onClick` re-selects the cleared stage: `chain = chain.then(() => save.setJSON('stages', { ...settled.stages.save, selected: run.stage })); void chain.then(() => kit.retry());`. Landscape: hooks in the right column from `top + 150`, boost bar at `top + 330` (existing), main button at the old hint position (`y(0.76)` of the kit).
- Persist order: the `stages` write is the FIRST item of the `chain` so Space / tap-anywhere retry (handled by the kit) always read the new `selected`.
- The kit's Home button, Space / Enter / tap-anywhere retry are unchanged (`consumeButtonTap` stops a button tap from double-retrying).

Don't add features, refactor other code, or "improve" beyond the test.

**Verify GREEN - Watch It Pass**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run build:local && npx playwright test e2e/neon-rush-stages.spec.ts`

Confirm:
- Test passes
- Other tests still pass
- Output pristine (no errors, warnings)
- `e2e/results.spec.ts` (other games' results) still passes: the kit flags are opt-in.

**Test fails?** Fix code, not test.

**Other tests fail?** Fix now.

**REFACTOR - Clean Up**
- Confirm `results.ts` no longer contains its own `fill` and no `medal`/`tier` references.

Keep tests green. Don't add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npx playwright test e2e/neon-rush-stages.spec.ts e2e/results.spec.ts`

Confirm:
- Refactor keeps tests green
- Other tests still pass
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add e2e/neon-rush-stages.spec.ts games/neon-rush-stages/src/results.ts games/neon-rush-stages/src/missionLabel.ts games/neon-rush-stages/src/missionLabel.test.ts && git commit -m "feat(neon-rush-stages): ✨ results show stage outcome, hooks and a Next stage / Play again button" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 35: Layout review in both orientations and removal of retired strings
**Exception Type:** Rendering review plus dead-key removal (no behavior)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval before execution). Not one of the pre-approved types unless stated.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `games/neon-rush-stages/src/strings.ts` (remove retired endless keys)
- Modify (only if overlaps are found): `games/neon-rush-stages/src/results.ts`, `titleExtras.ts`

**Implementation**
1. Screenshot review (scratchpad output only) of the title and the results (after a clear, after a death near the boss, with 3 hook lines, with the rewarded x2 button present via `?layout=`) in portrait 720x1280, landscape 1920x1080 and 800x450 (the CrazyGames iframe sizes). No overlap between: hook lines, stage coin line, coin bar, x2 button, boost bar, main button, Replay, Home, stage chips, missions, plane. The main button is the most prominent control and at least 88 (portrait) / 72 (landscape) logical px tall. Fix overlaps by shifting the offsets listed in Task 34 (never shrink the main button).
2. Remove the retired keys from BOTH languages in `strings.ts`: `tierStart.bronze|silver|gold`, `tier.none`, `tierHeader`, `tierLocked.*`, `tierChip.*`, `goal.medal`, `goal.best`, `resultNext`, `survived`, `medal.neon|diamond|legend`. First run `grep -rn "tierStart\|tier\.\|tierLocked\|tierChip\|tierHeader\|goal\.medal\|goal\.best\|resultNext\|'survived'\|medal\.neon\|medal\.diamond\|medal\.legend" games/neon-rush-stages/src --include=*.ts` and confirm only `strings.ts` matches (and `strings.test.ts` if it asserts them; update that assertion).

**Verification**
Run: `npm run typecheck && npx vitest run games/neon-rush-stages && npm run test:smoke`

Confirm:
- Screenshots archived in the scratchpad and attached to the owner review; no overlaps in the 3 layouts x 2 screens x 2 outcomes.
- The equal-keys test still passes after the removal; smoke green.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/src && git commit -m "chore(neon-rush-stages): 🎨 results/title layout fixes and retired endless strings removed" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

### Phase 6: Release prep (site only; CrazyGames later, as a new submission)

CrazyGames follow-up (stages 4-5, upgrade-gated progression, store presence, submission gate; starts after Task 40): `docs/plans/2026-12-05-neon-rush-stages-crazygames-readiness.md`.

Goal of the phase: covers and docs are updated, a fresh agent verifies everything at nightly strength, the build is pushed and confirmed live on the site, and the owner plays it. Nothing is submitted. Version stays `0.1.0` (single proposed number; `0.1.x` for feedback fixes; `1.0.0` at the first CrazyGames submission, in its own plan).

#### Task 36: Store cover and favicon art for the new game
**Exception Type:** Generated code (cover images rendered from SVG sources)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval): generated code (cover PNGs from SVG sources).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Create: `games/neon-rush-stages/store/src/portrait.svg`, `square.svg` (and a landscape source if `scripts/render-covers.ts` needs one; read it first)
- Modify: `games/neon-rush-stages/public/cover.svg`, `favicon.svg`
- Regenerate: `games/neon-rush-stages/store/*.png` via `npm run covers`

**Implementation**
1. Read `scripts/render-covers.ts` and `games/dodge-drop/store/record.json` to see which inputs the cover script expects per game.
2. Draw original SVGs (no third-party art): the cyan chubby plane (coordinates from `src/planeDesigns.ts`, design `cyan`) facing a storm-cloud boss with a boss bar, title text "Neon Rush: Storm Bosses" in the neon palette. Copy the dodge-drop favicon/cover only as a starting point; the lobby card uses `public/cover.svg` (`build-site`), so it must differ from Neon Rush's card.
3. `npm run covers` (needs the `store/` layout of the copied game; create `store/src/` and `store/record.json` mirroring dodge-drop's if the script requires them).
Note: the in-game title logo `public/assets/art/logo.png` still reads "Neon Rush" (the kit shows the logo instead of the title text); acceptable for a sibling game, tracked as an optional later asset (own lettering, same Orbitron approach documented in `assets/README.md`).

**Verification**
Run: `npm run covers && npm run build:site && ls -l games/neon-rush-stages/store`

Confirm:
- Covers exist at the sizes the script produces (800x1200, 800x800, 1920x1080), show the new plane and boss, are text-legible and not cropped; the lobby card appears in `dist/site/index.html` with the new cover; owner reviews them.
- `git status` shows only the intended files.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add games/neon-rush-stages/store games/neon-rush-stages/public && git commit -m "chore(neon-rush-stages): 🎨 original cover and favicon art" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 37: Docs: status, release notes, plan progress
**Exception Type:** Configuration-only (documentation)
**User Approval:** PENDING - PROPOSED EXCEPTION (needs owner approval): Configuration-only (documentation).
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:**
- Modify: `docs/STATUS.md` (in its existing language: a short entry that `neon-rush-stages` exists, site-only, not submitted)
- Create: `docs/specs/neon-rush-stages/release-notes.md`
- Modify: `docs/plans/2026-12-02-neon-rush-stages-boss.md` (Progress log; Status)

**Implementation**
- `release-notes.md`: what the game is, version `0.1.0`, the stage/boss table (copy from the spec), what is verified (test counts, nightly property seeds), what the owner should play-check (both orientations, 3 stages, 3 bosses, retry flow, results, shop), known limits (title logo, lobby shows no best, stage 3 difficulty), and the CrazyGames follow-up checklist: add `crazygames` to `targets`, add `store.crazygames` (`category`, `tags`, `progressSave: "sdk"`) and a `releases` entry, re-make covers/videos, listening check, Preview, `/publish-crazygames neon-rush-stages` (stops before Submit), owner clicks Submit, `npm run mark-released -- neon-rush-stages crazygames submitted`. Neon Rush stays site-only.
- `STATUS.md`: one line each for what exists, that Neon Rush is untouched, and the next step (owner playtest).

**Verification**
Run: `git diff --stat -- docs && npm run typecheck`

Confirm:
- Only the three docs changed; links resolve; the notes state that nothing was submitted and the owner clicks Submit.
- Output pristine (no errors, warnings)

**COMMIT**
Run:
`git add docs && git commit -m "docs(neon-rush-stages): 📝 release notes, status and plan progress" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`

#### Task 38: Independent full verification at nightly strength
**Goal:** A fresh agent (never the author) proves the whole batch is green and records the evidence.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none modified (report only; any fix goes back to the author as a new task).

**Procedure (dispatched by the commander to a fresh sonnet agent; the agent must not dispatch further):**
1. `npm run typecheck`
2. `PROPERTY_SEEDS=300 npm test`
3. `npm run test:smoke`
4. `npm run test:rwd` and `npm run test:site` (layouts and site pages; the lobby now has two game cards)
5. `npm run build:portals` then `npm run test:portals` (the new game is site-only, so it must be skipped cleanly; dodge-drop portal builds must be unchanged)
6. `git diff --stat bc3a3a6 -- games/dodge-drop` is empty.
7. Report pass/fail counts and the actual command output tails. A command blocked by a permission gate means STOP and report BLOCKED; never substitute reading files for running it (AGENTS.md).

**Verification / Confirm:**
- Every command exits 0; zero skipped property seeds; dodge-drop untouched.
- The commander writes the results into `docs/specs/neon-rush-stages/release-notes.md` (commit: `git commit -m "docs(neon-rush-stages): 📝 record full verification" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"`).

#### Task 39: Push, deploy and confirm the live site (owner-gated)
**Goal:** The site serves the new game at its own path and the owner can play it before any CrazyGames step.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none (process).

**Procedure:**
1. Batch the commits and push once: `git push origin master`. The local pre-push hook runs `npm run typecheck && npm test && npm run test:smoke` (`docs/ci.md`); never `SKIP_PREPUSH`.
2. Watch CI: `gh run watch` on the `deploy.yml` run until the deploy job is green. The `platform` filter (`games/**`) rebuilds the lobby, which now lists both games.
3. Confirm live (memory rule: pre-push passing does not mean live): `curl -s https://kyoangel.github.io/game_kyo/neon-rush-stages/ | grep -c "Storm Bosses"` is at least 1, `curl -sI https://kyoangel.github.io/game_kyo/neon-rush-stages/game/` returns 200, and `https://kyoangel.github.io/game_kyo/dodge-drop/` still serves Neon Rush 3.11.2 unchanged. Also `gh run list --workflow deploy.yml --limit 1` shows success.
4. Tell the owner the URL and the play-check list from `release-notes.md`.

**Confirm:**
- Live path works, dodge-drop unchanged, the lobby shows both cards.
- Claude never clicks Submit and does not touch CrazyGames in this plan.

#### Task 40: Owner playtest and go / no-go
**Goal:** The owner plays the live build and decides what changes before any CrazyGames work.
**Dispatch:** executing agents must not call Agent/Workflow/Task; return BLOCKED instead of delegating.

**Files:** none (process; findings go into the Progress log and the open-questions list).

**Procedure:** the owner plays Stage 1 to 3 in portrait and landscape, dies and retries, clears a boss, spends stars, checks the music change at the boss, and answers the 16 open questions in `docs/specs/neon-rush-stages/stages-boss.md` (the commander updates the spec with the answers). Balance changes are data edits: `STAGES` / `BOSSES` rows, `speedMul`, `clockStart`, `firstClearCoins` (each followed by `PROPERTY_SEEDS=100 npx vitest run games/neon-rush-stages/src/stages.test.ts games/neon-rush-stages/src/scheduleStage.test.ts`, which re-proves the event guards and survivability).

**Confirm:** owner approval recorded in `docs/STATUS.md`; a separate plan covers the CrazyGames new submission (version `1.0.0`).

---

## Testing Strategy
- Unit tests (vitest, colocated, all pure): `stageClouds` (deterministic, convert-only, bolt narrower than its cloud), `fairnessDrift`, `bossScript` (phases, pincer/fence geometry, lane >= 2.2 hit boxes), `stages` (table, phase lookup, speed-event guards), `scheduleStage` (3 stages x `PROPERTY_SEEDS` ramp + boss survivable, assist variants, determinism, incremental planning, < 5 % boss pruning, "property is meaningful" negative control), `stageProgress` (bar, progress score, results text), `stageBanners`, `stageSave` (sanitize, unlock, free restart, medals, Boss Aid, clear coins), `runSetup`, `progression`, `missions`, `settle`, `almostThere`, `stageLook`, strings (equal keys, formatting), `identity` (manifest, save namespace), kit `scoreFormat`.
- Integration tests: `SpawnScheduler` end to end per stage (ramp -> boss -> stop); `settleRun` pipeline over the stage save; `scripts/check-assets` over both games.
- E2E tests (Playwright, `e2e/neon-rush-stages.spec.ts` plus the auto smoke): boot, stage 1 clear flow with results and unlock, death -> same stage retry free, swaying clouds drawn where hit-tested, thunder columns, boss music, title chips (lock/select/start), results after a clear and after a near-boss death. Visual quality (cute bosses, banners, layout) is by screenshot review with the owner, not by assertion. `PROPERTY_SEEDS=100` in CI, 300 nightly.
- Regression guard: dodge-drop tests/e2e/diff are run unchanged in Tasks 18, 19, 30 and 38.

## Recommended Delivery Path
**`E2E path`**, because the work is user-facing, multi-layer (scheduler -> scene -> save -> results -> title -> kit), has complex state (stage unlock/resume/Boss Aid) and ships a new game with its own registration. The pure logic is still test-first with property tests (Phase 2 and the pure tasks of Phases 3 and 5), and each scene-level behavior is driven by a failing Playwright test before its wiring (Tasks 21, 25, 29, 33, 34). Pure rendering (boss art, bar polish, banners, tint, covers) cannot be asserted and is handled as PROPOSED EXCEPTION tasks with screenshot review. If the owner prefers the `Simplified TDD path`, keep Phase 2 and the pure tasks and replace the e2e-driven tasks by manual play checks (not recommended: the stage flow is the whole feature).

## Risks & Mitigations
- **Risk**: Duplicated code between dodge-drop and the new game drifts apart (two schedulers, two settle modules, two copies of art/audio, 1.9 MB duplicated in the site). -> Mitigation: the copy is deliberate (owner decision) and shares `packages/game-kit`; Task 3 keeps both asset sets verified; divergence is tracked in the Progress log. OPTIONAL LATER PHASE (NOT part of this delivery, no tasks here): if divergence stays small after the owner's playtest, extract the shared modules (planes/skins, `waves`, `fairness`, `schedule` core, workshop/boosts/economy, Chomp, graze) into a package (for example `packages/dodge-core`) consumed by both games, behind the existing tests of each.
- **Risk**: Stage 3 (old Legend speed, 150-250 s clock) is too hard to be a "third stage" and the first boss is too hard for casual players. -> Mitigation: boss speed multipliers 0.85-0.9, no walls in Stormling phase 1, assist and Boss Aid (free shield after 3 deaths), `clockStart` is data; owner playtest decides (open question 5).
- **Risk**: A boss pattern ever produces an unwinnable field. -> Mitigation: boss spawns go through the same `firstDeadEnd` pruner; walls/pincers are authored (lane always open); 300-seed property tests per stage, with and without the assist; the "property is meaningful" negative control.
- **Risk**: Rush / Overdrive / surge events collide with a boss or banner. -> Mitigation: window data chosen to avoid it (stage 1-2 bosses quiet, stage 3 surges authored) and guarded by `stages.test.ts` and `stageBanners.test.ts`; adding stage 4/5 must pass the same guards.
- **Risk**: The shared kit change (`progress` format, `resultsText`, `resultsOwnsRetryHint`) affects other games. -> Mitigation: additive and opt-in; Tasks 18-19 run the `packages/*` and dodge-drop suites and `e2e/results.spec.ts`.
- **Risk**: Same-origin save collision with dodge-drop. -> Mitigation: key prefix `gk:<slug>:` plus the identity test (Task 2).
- **Risk**: Missing imports leave typecheck/build red for Tasks 13-20 (one local batch). -> Mitigation: Tasks 12-21 are committed locally but not pushed; Task 20's check and Task 21's typecheck gate the batch; the pre-push hook would catch it anyway.
- **Risk**: Swaying clouds start up to 70 px away from their warning chevron. -> Mitigation: accepted (validator envelope is conservative); owner can ask for chevron-follows-cloud or smaller amplitude (`DRIFT_AMP` constant).
- **Risk**: Interstitial ad on every Play again / Next stage makes free restart feel slow on CrazyGames. -> Mitigation: behavior is the platform adapter's today and outside this plan (open question 11); revisit with the CrazyGames submission plan.
- **Risk**: The lobby shows no best for this game and the title logo still says "Neon Rush". -> Mitigation: documented in release notes; both are optional later polish.

## Success Criteria
- [ ] `games/neon-rush-stages` exists, is auto-registered (build, lobby, smoke, CI path filter), has its own save namespace (identity test) and version `0.1.0`, site-only.
- [ ] `git diff --stat bc3a3a6 -- games/dodge-drop` is empty and dodge-drop tests, e2e and portal build are unchanged.
- [ ] 3 stages (about 85 / 96 / 100 s) each ramp then boss, 3 original procedural bosses with 3 phases, a visible draining boss bar, banners, tint, music change; stages 4-5 addable by data.
- [ ] `PROPERTY_SEEDS=300 npm test` green: a way through always remains for every stage (ramp + boss) with and without the assist; boss pruning < 5 %; deterministic per seed.
- [ ] Death restarts the same stage free; first clear unlocks the next stage and pays clear coins once; Boss Aid after 3 deaths; no save migration code anywhere.
- [ ] Medals (per-stage Bronze/Silver/Gold), goal bar ("Boss in N s" / boss bar), missions (+2 boss missions), rank (unchanged formula), results (stage headline, up to 3 hooks, Next stage / Play again) work in portrait and landscape without overlaps; en and zh-TW complete.
- [ ] `npm run typecheck`, `npm run test:smoke`, `npm run test:rwd`, `npm run test:site`, `npm run test:portals` green, verified by an independent agent (Tasks 30 and 38).
- [ ] Pushed, CI deploy green, live site confirmed (new game at its path, Neon Rush unchanged); owner has played it. Nothing submitted to CrazyGames; Submit is clicked by the owner only, later, in a separate plan.

## Progress log
(the commander appends one entry per executed batch: tasks done, commits, test counts, deviations.)

- **2026-12-05, Batch 1 = Phase 1 (Tasks 1-4) - done.**
  - Commits: `5211d85` (T1 copy, 121 files), `bd27b50` (T2 `game.json` + `identity.test.ts`), `19bbc79` (T3 `assetTargets` in `scripts/check-assets.ts` + 2 tests), `1701ce0` (T4 onboarding slug param, `test:smoke` list, `e2e/neon-rush-stages.spec.ts`). Local only, not pushed (push is Task 39).
  - Files: `games/neon-rush-stages/**`, `package-lock.json`, `scripts/check-assets.ts`, `scripts/check-assets.test.ts`, `e2e/fixtures/onboarding.ts`, `e2e/neon-rush-stages.spec.ts`, `package.json`.
  - Verification: T1 copied suite 36 files / 287 tests green; T2 RED = ENOENT game.json as expected, GREEN 4/4, typecheck clean, `dist/local/neon-rush-stages/index.html` built; T3 RED = `assetTargets is not a function`, GREEN `scripts` 15 files / 115 tests, `check:assets` -> `assets ok`; T4 `npm run typecheck` clean, `npm test` 118 files / 973 tests green, `npm run test:smoke` 56 passed (incl. both neon-rush-stages smoke tests and the results overlay test for the new game); `git diff --stat games/dodge-drop` empty.
  - Deviations: executed inline by the commander (Opus), so commit trailers read `Claude Opus 5.5` instead of `Claude Sonnet 5.5`. `npm install` printed the pre-existing `install-scripts` allowScripts warnings (esbuild, fsevents), unrelated to this change.

- **2026-12-06, Batch 2 = Phase 2 (Tasks 5-11) - done.**
  - Commits: `fa4c703` (T5 `stageClouds.ts`, `Spawn.drift/bolt`), `7dfddc7` (T6 fairness widens swaying clouds), `df62adc` (T7 `bossScript.ts`, `Plan` exported), `62469bd` (T8 `stages.ts`), `5ca7560` (T9 scheduler stage mode), `a1665b7` (T10 `stageProgress.ts`), `31c1d55` (T11 `stageBanners.ts`). Local only, not pushed.
  - Verification: each task RED confirmed for the stated reason (module missing; T6 `expected null not to be null`; T9 exactly the 3 predicted failures, 11 guards passing) then GREEN. T9 at `PROPERTY_SEEDS=100`: scheduleStage 14 + schedule + fairness green (33 tests). Final `npx vitest run games/neon-rush-stages`: 44 files / 351 tests green (baseline before Phase 2: 37 files / 291 tests); `npm run typecheck` clean; `git diff --stat` on `games/dodge-drop` empty.
  - Deviations: none in code (plan code applied verbatim). T9 optional REFACTOR (extract `planBoss`) skipped. Test and impl files were extracted from the plan's code blocks by script rather than retyped.

- **2026-12-06, Batch 3 = Phase 3 (Tasks 12-21) - done.**
  - Commits: `79bc323` (T12 `stageSave.ts`), `5c45069` (T13 run config at the stage + Boss Aid), `3c33b7a` (T14 retire start tiers), `1e2d897` (T15 boss missions), `d3d6688` (T16 runState + settle for stages), `02bda49` (T17 stage/boss strings), `054e86f` (T18 kit `progress` score format), `5bbd188` (T19 kit `resultsText` / `resultsOwnsRetryHint`, stages use them), `bf95266` (T20 retire medals/goalBar/start tiers in results + title), `f413350` (T21 PlayScene wired for stages + 2 e2e tests). Local only, not pushed.
  - Verification: each task RED confirmed then GREEN. After T21: `npm run typecheck` clean (0 errors, first time since T13), `npx vitest run games/neon-rush-stages` 44 files / 361 tests, `npx vitest run games/dodge-drop packages/game-kit` 55 files / 427 tests, `npx playwright test e2e/neon-rush-stages.spec.ts` 3 passed (boots; stage 1 ramp -> 3 boss phases -> clear -> stage 2 unlocked; death keeps stage 2 and Play again restarts at clock >= 76). `git diff --stat c41266b HEAD -- games/dodge-drop` empty. `npm run test:smoke`: 56 passed, 2 failed, both `chrono-rush` (404 console errors from that game's own uncommitted WIP assets; unrelated to this batch).
  - Deviations: (1) T12/T16/T17/T19 impl and test files were extracted from the plan code blocks by script. (2) T12 RED was an empty module file (extraction slip), so the 15 tests failed on missing exports instead of a missing module; same cause. (3) T19: its `typecheck | grep -v PlayScene.ts` check still listed errors in `results.ts` and `titleExtras.ts` (retired `sanitizeStartTier` etc.), expected until T20 fixed them; kit/package files had none. (4) T19 `e2e/results.spec.ts` ran against the freshly built dodge-drop (the full `build:local` fails until T21, because of the copied PlayScene); dodge-drop and neon-rush-stages passed, `chrono-rush` failed on 404s as above. (5) T20 verification grep for `medals` also lists `stageSave.ts`, `settle.ts` and their tests (the per-stage medal save, intended) besides `PlayScene.ts`. (6) T21 REFACTOR: leftover comments mentioning tier/medal at `PlayScene.ts:42,606,995` were not reworded (sed attempt failed); the `sfx('medal')` calls are the sound name. (7) Under full-suite parallel load `scheduleStage.test.ts` "boss script barely needs the fairness pruner" once exceeded vitest's 5 s timeout (5053 ms); it passes alone and on rerun. Candidate for an explicit timeout in a later task.
  - Play locally: `npm run dev -w games/neon-rush-stages`.

- **2026-12-06, Batch 4 = Tasks 22, 23, 24, 24b (boss on screen, owner addition) - done.**
  - Commits: `515d9dc` (T22 boss bar notches + heating colours), `5351b2f` (T23 `bossArt.ts` Stormling), `d23a49a` (T24 banners), then a separate `test(...)` commit giving the pruner property test a 20 s timeout, then T24b (`bossThrow.ts` + test, `bossArt.ts` throw cue / lurk, PlayScene wiring). Local only, not pushed.
  - Verification: typecheck clean; `npx vitest run games/neon-rush-stages games/dodge-drop packages/game-kit` all green (bossThrow 13 tests RED then GREEN); `npx playwright test e2e/neon-rush-stages.spec.ts` 3 passed; screenshots (lurk, entrance, throw with trail; 720x1280 and 1920x1080) in the scratchpad `boss-shots/`; `git diff --stat d1fc137 HEAD -- games/dodge-drop` empty.
  - Deviations: (1) T22 the whole bar fill takes the phase colour (not only the current third), notches at 1/3 and 2/3. (2) T23 `BossView` constructor no longer uses parameter properties (`erasableSyntaxOnly`); entrance uses `entranceY` (Back.Out maths) instead of a tween so the boss can lean/bob; boss rest y is 215 (not 150) in both layouts so the body clears the portrait HUD goal bar; depth 3 body, 3.05 face. (3) T24 phase flash only from phase 2. (4) T24b: no existing reduced-motion setting, so `prefers-reduced-motion` is read via `matchMedia` (no lean, bob, squash or streak; mouth and puff only). Added test hook `__dd.throwInfo`.
