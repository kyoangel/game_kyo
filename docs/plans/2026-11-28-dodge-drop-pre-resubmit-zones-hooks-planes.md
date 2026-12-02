# Dodge Drop Pre-Resubmit Batch (Chubby Planes, Results Hooks, Sky Zones) Implementation Plan

> **For Agent:** Execute this plan task-by-task. Follow each step exactly, verify test results before proceeding, and commit after each task.
> **TDD Rule:** No production code without a failing test first.
> **Dispatch note (AGENTS.md):** Do not call Agent/Workflow/Task from inside an executing subagent. Verification of your own work (Phase D Task 18) is done by a fresh agent dispatched by the commander, never by the author.
> **Commit trailer:** every commit message ends with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (harness attribution reminder).

**Goal:** Make Neon Rush (`games/dodge-drop`, v3.11.1) visually coherent and cuter, and lengthen sessions (more runs per session, a reason to survive past 60 s and 120 s), then prepare the v3.12.0 CrazyGames resubmission package.
**Architecture:** Pure, vitest-tested logic modules (`planeDesigns.ts`, `almostThere.ts`, `zones.ts`, `zoneCloud.ts`) feed thin Phaser rendering code (`skyArt.ts`, `playArt.ts`, `results.ts`, `PlayScene.ts`). Zone clouds are produced inside `SpawnScheduler.planOne` BEFORE the fairness prune, and `firstDeadEnd` is taught a conservative envelope for sideways drift, so the existing "a way through always remains" guarantee still holds. All randomness for zone behaviour comes from a pure hash of the spawn time, so seeded runs stay reproducible and the main RNG stream is untouched.
**Tech Stack:** TypeScript, Phaser 3, vitest (colocated `*.test.ts`), Playwright smoke, npm workspaces.
**Complexity Path:** `Simplified TDD path` (see Recommended Delivery Path below).
**Status:** Phase A complete (live 3.11.2 + Chomp back to cube face `deb8f9a`). Phases B-D ON HOLD 2026-12-02: owner chose a stages-only + boss structure (`docs/specs/game-design/research-boss-stages.md` section 8), which supersedes Phase C and changes Phase B's medal-based hooks. A new spec + plan will replace them.

---

## Requirements

### User Stories
- As a player, I want my plane to be a short, round, chubby, friendly little plane with a big round cockpit "eye", so that the game feels cute and the style is coherent with the cloud theme.
- As a collector, I want each of the 8 skins to be a visibly different plane (still cosmetic only), so that buying a skin feels like getting something new.
- As a player who just died, I want up to three "almost there" lines (for example "4 s to Gold", "12 star coins to Sprout Boost") and a big Play again button, so that I immediately want one more run.
- As a skilled player, I want the sky to change at 60 s and 120 s with a banner, a new look, a music lift and a new kind of cloud, so that surviving longer shows me something new.
- As a CrazyGames reviewer, I want a polished, consistent game with 10+ minute sessions, so that the overall-quality bar is met.
- As the owner, I want to play the final build before any submission and click Submit myself.

### Acceptance Criteria
- Given any of the 8 skins, when its plane is drawn, then it is about as big on screen as today's plane: every pixel including the 3 px outline lies inside the current art box (56 x 56 centred in the 64 x 64 texture, i.e. x and y in [4, 60]) and the plane is at least as wide as the hit box (44.8 px). The hit box size and gameplay are unchanged (owner decision 2026-11-29: art may be a little larger than the hit box, as today, for a forgiving feel and a cute, readable plane).
- Given any skin, when its fuselage is measured, then height / width is at most 1.3 (chubby; the old plane was 3.0), each wing is at most 14 px wide (stubby), and the cockpit window radius is at least 7 px (big round "eye").
- Given the 8 skin ids, when designs are compared, then all 8 designs are pairwise different and an unknown saved skin id falls back to the cyan design without throwing (save data stays compatible).
- Given Chomp mode, when the plane is drawn, then it is the player's own skin plane with a mouth that opens and closes below the cockpit, still inside the 56 px art box, with the exhaust flame hidden and the clouds turning fluffy and edible as today.
- Given a finished run, when results render, then at most 3 hook lines show, ranked by closeness (smallest remaining fraction first), only for goals within half of their gap, and a Play again button (at least 88 logical px tall in portrait, 72 in landscape) is visible and Space / Enter / tap-anywhere still retry.
- Given landscape or portrait, when results render, then no hook line, the Play again button, the boost bar or the Home button overlap (checked by screenshot in both layouts).
- Given a run clock of 59.9 s then 60.0 s, when zones are evaluated, then the zone changes 1 to 2 at 60 s and 2 to 3 at 120 s, and these starts equal the Gold medal and `OVERDRIVE_T`.
- Given zone 2 or 3, when a banner is due while the tier-start banner, RUSH or OVERDRIVE banner is showing, then the zone banner waits until that banner ends.
- Given any seed 1..N (N = 300 nightly) and any start tier, when the schedule is planned to 240 s with zones on, then `firstDeadEnd` returns null (a way through always remains), and the spawn count with zones on equals the count with zones off when pruning is disabled (the late-density cap is untouched).
- Given the same seed twice, when planned, then the zone clouds (drifting, bolt) are identical (deterministic).
- Given en or zh-TW, when any new string key is read, then it exists in both languages (`strings.test.ts` equal-keys test).
- Given the v3.12.0 build, when the owner plays, then the flow Title, Play, Results, Play again works in portrait and landscape and the live site reports 3.12.0.

### Assumptions, Constraints, and Scope Boundaries
- In scope order: Phase A (planes + Chomp look), Phase B (results hooks), Phase C (3 zones), Phase D (release prep). Not in scope: in-run 3-pick perks, daily challenge, ads, leaderboards, new audio assets, any database. No database change anywhere in this plan.
- Art is code-drawn (Phaser Graphics to `generateTexture`) in `src/skyArt.ts` / `src/skinArt.ts` / `src/playArt.ts`; shipped PNGs in `public/assets/art/` are only backdrops, ring, logo. This plan stays procedural and original (no third-party art).
- Plane art size stays as today (owner decision 2026-11-29): the current plane art spans about 56 px (wings x 4..60) while `PLAYER_HITBOX_W` is 44.8 (`src/waves.ts:12`); art a little larger than the hit box gives a forgiving feel. The designs below are authored in a 44.8 px design box and scaled by `PLANE_ART_SCALE = 1.2` about the texture centre, so the art (outline included) stays inside [4, 60] and is at least 44.8 px wide. `PlayScene` still scales the sprite by `cfg.playerScale` and by 1.15 in Chomp (`src/PlayScene.ts:792-793`); no collision code changes.
- Skins stay cosmetic. `SKINS` ids, costs, colours, trails and the `skins` / `skin` save keys are not changed (`src/economy.ts:10-19`). Only display names are retitled (en + zh-TW).
- Zone starts are 0 / 60 / 120 s. The existing run clock is `this.t` (PlayScene) and spawn time `at`; start tiers (Silver at 30 s, Gold at 60 s) begin the clock inside a zone, which `zoneAt` handles.
- Version bump is done once, in Phase D (3.12.0), because pushes are batched (memory: accumulate small changes, push as one batch). Phase A to C commits do not touch `game.json`.
- Pre-push hook runs `npm run typecheck && npm test && npm run test:smoke` (`docs/ci.md`); `SKIP_PREPUSH` is not used.
- Owner plays before any CrazyGames submission; Submit is always clicked by the owner (never by Claude).

## Architecture Review

### Reusable components and similar implementations
- `drawPlane`, `drawFlame` in `games/dodge-drop/src/skyArt.ts:99-157` and `skinTextureKey` in `src/skinArt.ts` (texture key `dd-skin-<id>`, 64 x 64). `cloudLobes` test in `src/skyArt.test.ts` is the pattern for "art stays inside the hit box" bounds tests.
- Chomp art: `dd-chomp-open` / `dd-chomp-closed` / `dd-chomp-ring` in `src/playArt.ts` (cyan cube chomper, `ensurePlayTextures`), used at `src/PlayScene.ts:798-810`; edible clouds via `edibleBlockTexture` (`src/playArt.ts:57`) and `drawFluffyCloud` (`src/skyArt.ts:82`).
- Results hook: `ddResults` (`src/results.ts:44`), `nextGoal` (`src/goalBar.ts`), `nearGoal` / `settleRun` (`src/settle.ts`), `MEDALS` (`src/medals.ts`), `missionTarget` (`src/missions.ts:45`), `missionLabel` (`src/missionLabel.ts`). Kit retry flow is in `packages/game-kit/src/scenes/GameOverScene.ts:226-251` (tap-anywhere text, Home button, Space/Enter/pointer retry).
- Zones: banner queue `nextToastSlot` / `rushBannerUntil` (`src/toastSlot.ts`), `countdownAt` (`src/countdown.ts`), music `musicRate` (`src/musicTempo.ts`), mode/layers `musicMode` / `layerCount` / `setLayers` (`src/PlayScene.ts:1028-1146`), spawn pipeline `SpawnScheduler.planOne/planUntil/inject` (`src/schedule.ts`), fairness `firstDeadEnd` (`src/fairness.ts`), block telegraph chevrons for every block (`src/PlayScene.ts` `TELEGRAPH`, `acquireChev`).

### Affected layers and key data flow
1. Skin selection (`skin` save key) to `skinTextureKey` to `drawPlane(g, fill, skinId)` to texture to player image / Shop panel / title backdrop (`src/backdrop.ts`) / skins panel (`src/skinsPanel.ts`).
2. Run end: `RunState` (registry) to `settleRun` to `Settled` to NEW `almostThere()` to results render + `__dd.results.hooks` test hook.
3. Planning: `waveKindAt` / `planWave` to NEW `applyZoneBehaviour(fresh, isWall)` to prune (`firstDeadEnd` with drift envelope) to `planUntil` output (now carries `drift`, `bolt`) to `PlayScene.schedule` pending to `spawnBlock`.

### Mermaid user journey
```mermaid
journey
  title Neon Rush session after this batch
  section Pick and fly
    Open title and see a chubby skin plane: 4: Player
    Buy or pick one of 8 distinct planes in the Shop: 5: Player
    Start a run, plane banks and flame glows: 5: Player
  section Go deeper
    Pass 60 s, Zone 2 banner, dusk tint, music lifts: 5: Player
    Dodge sideways-drifting clouds: 4: Player
    Pass 120 s, Zone 3 banner with Overdrive, thunder columns warn first: 5: Player
  section Almost there
    Hit a storm cloud, see the results: 3: Player
    Read 4 s to Gold and 12 star coins to next upgrade: 5: Player
    Tap the big Play again button: 5: Player
  section Release
    Owner plays the build and checks both layouts: 5: Owner
    Owner clicks Submit on CrazyGames: 5: Owner
```

### Exact file paths that will likely change
New: `games/dodge-drop/src/planeDesigns.ts`, `planeDesigns.test.ts`, `almostThere.ts`, `almostThere.test.ts`, `zones.ts`, `zones.test.ts`, `zoneCloud.ts`, `zoneCloud.test.ts`.
Modified: `src/skyArt.ts`, `src/skinArt.ts`, `src/playArt.ts`, `src/PlayScene.ts`, `src/results.ts`, `src/strings.ts`, `src/strings.test.ts`, `src/waves.ts` (Spawn type), `src/fairness.ts`, `src/fairness.test.ts`, `src/schedule.ts`, `src/schedule.test.ts`, `src/musicTempo.ts`, `src/musicTempo.test.ts`, `src/toastSlot.ts`, `src/toastSlot.test.ts`, `packages/game-kit/src/defineGame.ts`, `packages/game-kit/src/scenes/GameOverScene.ts`, `e2e/dodge-drop.spec.ts`, `games/dodge-drop/game.json`, `docs/specs/dodge-drop/v3-resubmit-notes.md`, `docs/STATUS.md`, `games/dodge-drop/store/src/portrait.svg`, `games/dodge-drop/store/src/square.svg`, regenerated `games/dodge-drop/store/*.png`.

Test command conventions (repo root `/Users/kyolai/Projects/Personal/game-factory`): single file `npx vitest run games/dodge-drop/src/<file>.test.ts`; typecheck `npm run typecheck`; all tests `npm test`; nightly strength `PROPERTY_SEEDS=300 npm test`; smoke `npm run test:smoke`.

---

## Implementation Steps

### Phase A: Night-sky theme phase 2 (chubby planes, one design per skin, Chomp look)

#### Task 1: Pure chubby plane designs for all 8 skins
**Goal:** Prove each skin has a distinct, chubby, stubby-winged, big-eyed plane whose outline stays inside today's 56 px art box and that is at least as wide as the 44.8 px hit box.

**Files:**
- Create: `games/dodge-drop/src/planeDesigns.ts` (NEW file)
- Test: `games/dodge-drop/src/planeDesigns.test.ts` (NEW file)

**RED - Write Failing Test**
```ts
// games/dodge-drop/src/planeDesigns.test.ts
import { describe, expect, it } from 'vitest';
import { SKINS } from './economy.ts';
import { PLAYER_HITBOX_W } from './waves.ts';
import {
  CHEEK, PLANE_DESIGNS, PLANE_STROKE, PLANE_TEX, bounds, planeDesign, type Prim,
} from './planeDesigns.ts';

const ART_BOX = 56; // today's plane art span; art may exceed the 44.8 px hit box, as today
const LO = (PLANE_TEX - ART_BOX) / 2; // 4
const HI = PLANE_TEX - LO; // 60
const all = (d: ReturnType<typeof planeDesign>): Prim[] => [...d.body, ...d.wings, ...d.tail, ...d.extras];

describe('plane designs', () => {
  it('has one design per skin id', () => {
    for (const s of SKINS) expect(PLANE_DESIGNS[s.id], s.id).toBeDefined();
  });
  it('all 8 designs are pairwise different', () => {
    const sig = SKINS.map((s) => JSON.stringify(PLANE_DESIGNS[s.id]!.body.concat(PLANE_DESIGNS[s.id]!.wings, PLANE_DESIGNS[s.id]!.extras)));
    expect(new Set(sig).size).toBe(SKINS.length);
  });
  it('is not shrunk: every plane is at least as wide as the hit box', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      expect(b.x1 - b.x0 + PLANE_STROKE, s.id).toBeGreaterThanOrEqual(PLAYER_HITBOX_W);
    }
  });
  it('every pixel including the outline is inside today\'s art box', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      const h = PLANE_STROKE / 2;
      expect(b.x0 - h, `${s.id} x0`).toBeGreaterThanOrEqual(LO - 1e-9);
      expect(b.x1 + h, `${s.id} x1`).toBeLessThanOrEqual(HI + 1e-9);
      expect(b.y0 - h, `${s.id} y0`).toBeGreaterThanOrEqual(LO - 1e-9);
      expect(b.y1 + h, `${s.id} y1`).toBeLessThanOrEqual(HI + 1e-9);
    }
  });
  it('is centred horizontally (left/right symmetric)', () => {
    for (const s of SKINS) {
      const b = bounds(all(PLANE_DESIGNS[s.id]!));
      expect((b.x0 + b.x1) / 2, s.id).toBeCloseTo(PLANE_TEX / 2, 2);
    }
  });
  it('is chubby: fuselage height / width <= 1.3, stubby wings <= 17 px each (14 px design x 1.2)', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      expect((b.y1 - b.y0) / (b.x1 - b.x0), `${s.id} ratio`).toBeLessThanOrEqual(1.3);
      for (const w of d.wings) {
        const wb = bounds([w]);
        expect(wb.x1 - wb.x0, `${s.id} wing`).toBeLessThanOrEqual(16.81);
      }
    }
  });
  it('has a big round cockpit window inside the fuselage', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      expect(d.window.r, s.id).toBeGreaterThanOrEqual(7);
      expect(d.window.cx - d.window.r).toBeGreaterThanOrEqual(b.x0);
      expect(d.window.cx + d.window.r).toBeLessThanOrEqual(b.x1);
      expect(d.window.cy - d.window.r).toBeGreaterThanOrEqual(b.y0);
      expect(d.window.cy + d.window.r).toBeLessThanOrEqual(b.y1);
    }
  });
  it('blush cheeks sit inside the fuselage', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const b = bounds(d.body);
      const cy = d.window.cy + CHEEK.dy;
      expect(PLANE_TEX / 2 - CHEEK.dx - CHEEK.rx).toBeGreaterThanOrEqual(b.x0);
      expect(PLANE_TEX / 2 + CHEEK.dx + CHEEK.rx).toBeLessThanOrEqual(b.x1);
      expect(cy + CHEEK.ry).toBeLessThanOrEqual(b.y1);
    }
  });
  it('an unknown saved skin id falls back to the cyan design', () => {
    expect(planeDesign('no-such-skin')).toBe(PLANE_DESIGNS.cyan);
  });
});
```

**Requirements:**
- One behavior (design geometry); real code, no mocks.

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts`

Confirm:
- Fails with "Failed to resolve import ./planeDesigns.ts" (module missing), not a typo elsewhere.
- Fails because the feature is missing.

**Test passes?** You are testing existing behavior. Fix test.

**Test errors?** Fix the error, re-run until it fails for the right reason (a pure missing-module failure is the expected RED here).

**GREEN - Minimal Code**
```ts
// games/dodge-drop/src/planeDesigns.ts  (NEW)
import { PLAYER_HITBOX_W } from './waves.ts';

export interface Pt { x: number; y: number }
export type Prim =
  | { k: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { k: 'poly'; pts: Pt[] };

export interface PlaneDesign {
  id: string;
  /** Fuselage (filled with the skin colour, white soft outline). */
  body: Prim[];
  /** Stubby wings, both sides already mirrored. */
  wings: Prim[];
  tail: Prim[];
  /** Skin-specific decoration (sprout leaves, nose cone). */
  extras: Prim[];
  /** Big round cockpit window: drawn as an "eye". */
  window: { cx: number; cy: number; r: number };
}

export const PLANE_TEX = 64;
export const PLANE_STROKE = 3;
/** Blush cheeks relative to the window centre (x offset from the plane axis). */
export const CHEEK = { dx: 9.5, dy: 9, rx: 2.6, ry: 1.8 };

const C = PLANE_TEX / 2;
const E = (cx: number, cy: number, rx: number, ry: number): Prim => ({ k: 'ellipse', cx, cy, rx, ry });
const P = (...pts: [number, number][]): Prim => ({ k: 'poly', pts: pts.map(([x, y]) => ({ x, y })) });
const mirror = (p: Prim): Prim =>
  p.k === 'ellipse'
    ? { ...p, cx: PLANE_TEX - p.cx }
    : { k: 'poly', pts: p.pts.map((q) => ({ x: PLANE_TEX - q.x, y: q.y })) };
const sym = (p: Prim): Prim[] => [p, mirror(p)];

function starPts(cx: number, cy: number, ro: number, ri: number): Prim {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return P(...pts);
}
function hexPts(cx: number, cy: number, r: number): Prim {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return P(...pts);
}

const tail = (): Prim[] => [E(C, 50, 6, 2.8)];

const RAW_DESIGNS: Record<string, PlaneDesign> = {
  // Classic chubby jet: egg body, oval nubs, dome cockpit.
  cyan: { id: 'cyan', body: [E(C, 33, 14, 17)], wings: sym(E(18, 37, 6, 4.5)), tail: tail(), extras: [], window: { cx: C, cy: 27, r: 8 } },
  // Sprout: leaf wings and two seedling leaves on the nose.
  lime: {
    id: 'lime', body: [E(C, 33, 14, 17)],
    wings: sym(P([25, 38], [16, 31], [11, 35], [14, 41])), tail: tail(),
    extras: [E(28.5, 14, 3.5, 2.2), E(35.5, 14, 3.5, 2.2)], window: { cx: C, cy: 27, r: 8 },
  },
  // Bubble: round ball body, tiny nubs, huge window.
  orb: { id: 'orb', body: [E(C, 33, 16, 16)], wings: sym(E(16, 38, 4.5, 3.5)), tail: [], extras: [], window: { cx: C, cy: 28, r: 9.5 } },
  // Paper dart: triangle wings and a nose cone.
  tri: {
    id: 'tri', body: [E(C, 34, 13, 16)], wings: sym(P([21, 34], [12, 44], [22, 44])), tail: tail(),
    extras: [P([32, 11.5], [26, 20], [38, 20])], window: { cx: C, cy: 29, r: 8 },
  },
  // Gem: diamond wings.
  diamond: {
    id: 'diamond', body: [E(C, 33, 13, 16.5)], wings: sym(P([23, 32], [12, 38], [23, 44], [26, 38])), tail: tail(),
    extras: [], window: { cx: C, cy: 27, r: 7.5 },
  },
  // Honeycomb: hexagonal body.
  hex: { id: 'hex', body: [hexPts(C, 33, 17)], wings: sym(E(17.5, 38, 5.5, 4)), tail: tail(), extras: [], window: { cx: C, cy: 28, r: 8 } },
  // Starwing: tiny star wings.
  star: { id: 'star', body: [E(C, 33, 14, 16.5)], wings: sym(starPts(17, 38, 5.8, 2.6)), tail: tail(), extras: [], window: { cx: C, cy: 27, r: 8 } },
  // Prism: faceted octagon body (rainbow-cycled colour from the skin tint).
  prism: {
    id: 'prism',
    body: [P([32, 15], [44, 21], [47, 33], [44, 45], [32, 51], [20, 45], [17, 33], [20, 21])],
    wings: sym(P([22, 32], [13, 37], [13, 41], [22, 44])), tail: [], extras: [], window: { cx: C, cy: 28, r: 8.5 },
  },
};

/** Designs are authored in a 44.8 px box; scale about the texture centre so on-screen size matches today's ~56 px plane. */
export const PLANE_ART_SCALE = 1.2;
const sc = (v: number): number => PLANE_TEX / 2 + (v - PLANE_TEX / 2) * PLANE_ART_SCALE;
const scalePrim = (p: Prim): Prim =>
  p.k === 'ellipse'
    ? { ...p, cx: sc(p.cx), cy: sc(p.cy), rx: p.rx * PLANE_ART_SCALE, ry: p.ry * PLANE_ART_SCALE }
    : { ...p, pts: p.pts.map((q) => ({ x: sc(q.x), y: sc(q.y) })) };
const scaleDesign = (d: PlaneDesign): PlaneDesign => ({
  ...d,
  body: d.body.map(scalePrim), wings: d.wings.map(scalePrim), tail: d.tail.map(scalePrim), extras: d.extras.map(scalePrim),
  window: { cx: sc(d.window.cx), cy: sc(d.window.cy), r: d.window.r * PLANE_ART_SCALE },
});
export const PLANE_DESIGNS: Record<string, PlaneDesign> = Object.fromEntries(
  Object.entries(RAW_DESIGNS).map(([k, d]) => [k, scaleDesign(d)]),
);

export const PLANE_HITBOX = PLAYER_HITBOX_W;

/** Unknown / future skin ids fall back to the default plane so save data never breaks. */
export function planeDesign(skinId: string): PlaneDesign {
  return PLANE_DESIGNS[skinId] ?? PLANE_DESIGNS.cyan!;
}

export function bounds(prims: readonly Prim[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number): void => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const p of prims) {
    if (p.k === 'ellipse') { add(p.cx - p.rx, p.cy - p.ry); add(p.cx + p.rx, p.cy + p.ry); }
    else for (const q of p.pts) add(q.x, q.y);
  }
  return { x0, y0, x1, y1 };
}
```
Note: raw numbers were checked by hand against [9.6, 54.4] including the 1.5 px half-stroke; after the 1.2 scale they land inside [4, 60]. If a test reports a violation, adjust that prim rather than relaxing the test. If `PlaneDesign` declares fields beyond body/wings/tail/extras/window, scale any coordinate fields the same way.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts && npm run typecheck`

Confirm:
- All planeDesigns tests pass; typecheck clean.
- Output pristine.

**Test fails?** Fix code (shrink the offending prim), not the test.

**REFACTOR - Clean Up**
- Keep helper names (`E`, `P`, `sym`) local; add a one-line doc comment per design (already present).
- Do not add behavior.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts games/dodge-drop/src/skyArt.test.ts games/dodge-drop/src/skinFx.test.ts`

Confirm:
- Still green; other tests still pass; output pristine.

**COMMIT**
Run:
`git add games/dodge-drop/src/planeDesigns.ts games/dodge-drop/src/planeDesigns.test.ts && git commit -m "feat(dodge-drop): ✨ chubby plane designs, one per skin, kept to today's plane size"` (append the trailer).

#### Task 2: Pure Chomp-plane mouth spec
**Goal:** Prove Chomp mode draws the skin's own plane with a mouth that fits the art box, sits under the cockpit and opens wider than it closes.

**Files:**
- Modify: `games/dodge-drop/src/planeDesigns.ts`
- Test: `games/dodge-drop/src/planeDesigns.test.ts`

**RED - Write Failing Test** (append to the existing test file; add `chompMouth` to the import)
```ts
describe('chomp plane mouth', () => {
  it('opens wider than it closes and sits under the cockpit window', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const open = chompMouth(d, true);
      const shut = chompMouth(d, false);
      expect(open.ry, s.id).toBeGreaterThan(shut.ry);
      expect(open.cy - open.ry, s.id).toBeGreaterThanOrEqual(d.window.cy + d.window.r + 1);
    }
  });
  it('stays inside the fuselage box and the hit box', () => {
    for (const s of SKINS) {
      const d = PLANE_DESIGNS[s.id]!;
      const m = chompMouth(d, true);
      const b = bounds(d.body);
      expect(m.cx - m.rx).toBeGreaterThanOrEqual(b.x0);
      expect(m.cx + m.rx).toBeLessThanOrEqual(b.x1);
      expect(m.cy + m.ry).toBeLessThanOrEqual(b.y1);
      expect(m.cy + m.ry + PLANE_STROKE / 2).toBeLessThanOrEqual(HI + 1e-9);
    }
  });
  it('has crumbs-eating teeth count 4', () => {
    expect(chompMouth(PLANE_DESIGNS.cyan!, true).teeth).toBe(4);
  });
});
```

**Requirements:**
- One behavior; no mocks.

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts`

Confirm:
- Fails with "chompMouth is not a function" / not exported (feature missing).

**Test passes?** Fix test. **Test errors?** Fix until it fails correctly.

**GREEN - Minimal Code** (append to `planeDesigns.ts`)
```ts
export interface Mouth { cx: number; cy: number; rx: number; ry: number; teeth: number }

/** Chomp-mode mouth under the cockpit; `open` is the wide phase of the chew animation. */
export function chompMouth(d: PlaneDesign, open: boolean): Mouth {
  const ry = open ? 4.5 : 1.2;
  const top = d.window.cy + d.window.r + 2;
  return { cx: PLANE_TEX / 2, cy: top + ry, rx: 6, ry, teeth: 4 };
}
```
If the bounds test fails for orb (window radius 9.5), lower that skin's window radius to 9 rather than loosening the test.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts && npm run typecheck`

Confirm: passes, pristine.

**REFACTOR - Clean Up**
- Extract `MOUTH_OPEN_RY` / `MOUTH_SHUT_RY` constants. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts`

Confirm: green, pristine.

**COMMIT**
Run:
`git add games/dodge-drop/src/planeDesigns.ts games/dodge-drop/src/planeDesigns.test.ts && git commit -m "feat(dodge-drop): ✨ chomp plane mouth spec that fits the art box"` (append the trailer).

#### Task 3: Retitle skin names to match the new planes (en + zh-TW)
**Goal:** Prove every skin still has a name in both languages and that names are unique now that skins are planes rather than shapes.

**Files:**
- Modify: `games/dodge-drop/src/strings.ts` (lines 110 and 116 for en, 223 and 229 for zh-TW)
- Test: `games/dodge-drop/src/strings.test.ts`

Justification: the skin used to be "the shape emblem" (Triangle, Hexagon...). With one plane design per skin the names should describe the plane: cyan Classic, lime Sprout, orb Bubble, tri Paper Dart, diamond Gem, hex Honeycomb, star Starwing, prism Prism. Ids and save data are untouched (`skin.<id>` keys keep their ids).

**RED - Write Failing Test** (append to `strings.test.ts`; add `import { SKINS } from './economy.ts';`)
```ts
describe('skin names match the plane designs', () => {
  const EXPECT_EN: Record<string, string> = {
    cyan: 'Classic', lime: 'Sprout', orb: 'Bubble', tri: 'Paper Dart', diamond: 'Gem', hex: 'Honeycomb', star: 'Starwing', prism: 'Prism',
  };
  it('every skin has a unique name in both languages', () => {
    for (const loc of ['en', 'zh-TW'] as const) {
      const names = SKINS.map((s) => strings[loc]![`skin.${s.id}`]);
      for (const n of names) expect(n).toBeTruthy();
      expect(new Set(names).size).toBe(SKINS.length);
    }
  });
  it('uses the plane names in English', () => {
    for (const s of SKINS) expect(strings.en![`skin.${s.id}`]).toBe(EXPECT_EN[s.id]);
  });
});
```

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts`

Confirm: fails on "uses the plane names in English" (expected 'Classic' received 'Cyan', and so on); the uniqueness test already passes. Fails because the names are not changed yet.

**GREEN - Minimal Code**
In `strings.ts` replace (en) `'skin.lime': 'Lime', 'skin.orb': 'Orb', 'skin.tri': 'Triangle', 'skin.diamond': 'Diamond'`, `'skin.hex': 'Hexagon', 'skin.star': 'Star', 'skin.prism': 'Prism', 'skin.cyan': 'Cyan'` with the plane names above, and (zh-TW) with: cyan 經典, lime 嫩芽, orb 泡泡, tri 紙飛機, diamond 寶石, hex 蜂巢, star 星翼, prism 稜鏡. Before editing, run `grep -rn "Triangle\|Hexagon\|萊姆\|六角\|青藍" games/dodge-drop e2e --include=*.ts --include=*.json -l` and update any test or doc that asserts the old names.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts games/dodge-drop/src/skinsState.test.ts && npm run typecheck`

Confirm: pass, pristine; equal-keys test still green.

**REFACTOR - Clean Up**
- Keep line lengths consistent with surrounding entries. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src`

Confirm: whole dodge-drop unit suite green.

**COMMIT**
Run:
`git add games/dodge-drop/src/strings.ts games/dodge-drop/src/strings.test.ts && git commit -m "feat(dodge-drop): ✨ retitle skins after their new plane designs (en + zh-TW)"` (append the trailer).

#### Task 4: Render the chubby planes (drawPlane + flame offset)
**Exception Type:** Rendering-only (Phaser Graphics drawing). **EXCEPTION — needs owner approval.** This is NOT one of the three pre-approved exception types (throwaway prototype, generated code, configuration-only); pixels drawn by Phaser cannot be unit-tested for "cute". Its geometry IS test-driven in Tasks 1-2, so this task only translates tested data into draw calls.
**User Approval:** PENDING. Owner must approve before execution.
**Files:**
- Modify: `games/dodge-drop/src/skyArt.ts` (`drawPlane` signature becomes `(g, fill, skinId: string)`, import `planeDesign`, `PLANE_STROKE`, `CHEEK`)
- Modify: `games/dodge-drop/src/skinArt.ts` (call `drawPlane(g, fill, skin.id)`)
- Modify: `games/dodge-drop/src/PlayScene.ts` (flame y offset at line 453 and wherever `updateFlame` positions it, `src/PlayScene.ts:823+`)
- Test (existing, must stay green): `games/dodge-drop/src/planeDesigns.test.ts`, `games/dodge-drop/src/skyArt.test.ts`, `games/dodge-drop/src/art.test.ts`

**Implementation**
- `drawPlane`: for each prim in `tail`, `wings`, `body`, `extras` (that order): `fillStyle(fill)`, ellipse -> `fillEllipse(cx, cy, rx*2, ry*2)` + `strokeEllipse`, poly -> `fillPoints(pts, true)` + `strokePoints(pts, true)` and add a `fillCircle(x, y, 1.5)` in the outline colour at each vertex so corners read soft/rounded. `lineStyle(PLANE_STROKE, 0xffffff, 0.9)` (soft outline, slightly translucent).
- Cockpit as an eye: dark ring (`0x1a1033`, radius r+1.5), pale glass fill `0xb8f6ff` radius r, a dark pupil `fillCircle(cx + 1, cy + 1.5, r * 0.42)` in `0x1a1033`, and a white highlight `fillCircle(cx - r*0.35, cy - r*0.4, r*0.28)`.
- Blush cheeks: two `fillEllipse` at `(C +/- CHEEK.dx, window.cy + CHEEK.dy, CHEEK.rx*2, CHEEK.ry*2)` in `0xff7ad9` alpha 0.55.
- Wing stripe highlight: a single white alpha 0.3 ellipse on each wing is optional; skip if it clutters at 64 px.
- Flame: the plane bottom is now about 21 px below the sprite centre (was 32), so move the flame origin from `PLAYER_Y + 30` to `PLAYER_Y + 20` (scaled by the same factor `updateFlame` applies); the banking tween and flame growth are untouched.
- `prism` keeps its `cycle` tint behaviour (white fill + tint, `src/skinArt.ts:12`).

**Verification**
Run: `npx vitest run games/dodge-drop/src/planeDesigns.test.ts games/dodge-drop/src/skyArt.test.ts games/dodge-drop/src/art.test.ts && npm run typecheck && npm run build:local`

Then screenshot review (scratchpad output only): `npm run dev -w @gf-game/dodge-drop`, open the Shop skins panel (all 8 planes), the title (plane idling, `src/backdrop.ts`), and a live run in portrait and landscape; confirm per skin: reads as chubby and cute, eye reads as a face, flame attached to the tail, nothing extends beyond the old collision footprint, the 8 planes are distinguishable at the shop-card size.

Confirm:
- Geometry tests green (art inside hit box, chubby ratios, 8 distinct designs).
- Typecheck and local build clean, no console errors.
- Owner-visible screenshots archived in the scratchpad and attached to the owner review.
- Output pristine (no errors, warnings).

**COMMIT**
Run:
`git add games/dodge-drop/src/skyArt.ts games/dodge-drop/src/skinArt.ts games/dodge-drop/src/PlayScene.ts && git commit -m "feat(dodge-drop): ✨ draw chubby round planes with eye cockpit and soft outline, flame re-attached"` (append the trailer).

#### Task 5: Render the Chomp plane and sky-themed Chomp look
**Exception Type:** Rendering-only. **EXCEPTION — needs owner approval.**
**User Approval:** PENDING.
**Files:**
- Modify: `games/dodge-drop/src/playArt.ts` (replace the cyan-cube `dd-chomp-open` / `dd-chomp-closed` generation in `ensurePlayTextures` at about lines 136-170 with per-skin textures)
- Modify: `games/dodge-drop/src/PlayScene.ts` (lines 798-810 select `dd-chomp-open/closed`)
- Test (existing, must stay green): `games/dodge-drop/src/planeDesigns.test.ts`

**Implementation**
- New helper in `playArt.ts`: `chompPlaneKey(scene, skin, open): string` builds `dd-chomp-<skinId>-<open|shut>` once by calling the same `drawPlane` as Task 4 and then drawing the mouth from `chompMouth(design, open)` (dark `0x1a1033` ellipse, white tooth triangles along its top edge, `teeth` count from the spec). The cockpit pupil looks up in Chomp (excited eye).
- `PlayScene` uses `chompPlaneKey(this, this.skin, open)` in place of the two fixed keys; the existing 1.15 scale, chew timing, `dd-chomp-ring` and the hidden flame in Chomp stay as they are. Clouds already turn into fluffy edible clouds (`edibleBlockTexture`, `drawFluffyCloud`): keep them, and make the edible-cloud glow cyan as today so Chomp reads as "plane eats clouds".
- No hit-box or gameplay change (Chomp hit width stays `PLAYER_HITBOX_W * 1.15` at `src/PlayScene.ts:1165`).

**Verification**
Run: `npx vitest run games/dodge-drop/src && npm run typecheck && npm run build:local`

Then screenshot review: start a run with the Chomp boost, take a fatal hit (or use the existing `__dd` test hooks), capture open and shut frames for at least cyan, orb and prism, and the edible clouds; confirm the mouth is below the eye, nothing leaves the old collision footprint, flame is hidden.

Confirm:
- Unit suite green; build clean; screenshots show a plane that is recognisably the equipped skin, chewing.
- Output pristine.

**COMMIT**
Run:
`git add games/dodge-drop/src/playArt.ts games/dodge-drop/src/PlayScene.ts && git commit -m "feat(dodge-drop): ✨ chomp mode is the skin's plane with a chewing mouth in the night sky"` (append the trailer).

---

### Phase B: Results-screen "almost there" hooks

#### Task 6: Pure `almostThere` ranking and line formatting
**Goal:** Prove up to three hooks are chosen from medal, upgrade/skin goal and active missions, only when close, ranked by closeness, deterministic on ties.

**Files:**
- Create: `games/dodge-drop/src/almostThere.ts` (NEW file)
- Test: `games/dodge-drop/src/almostThere.test.ts` (NEW file)

**RED - Write Failing Test**
```ts
// games/dodge-drop/src/almostThere.test.ts
import { describe, expect, it } from 'vitest';
import { PLAY_AGAIN_SIZE, almostThere, hookLine } from './almostThere.ts';
import type { Mission } from './missions.ts';

const none: Mission[] = [];

describe('almostThere', () => {
  it('shows the next medal when within half of its gap and ranks it by remaining fraction', () => {
    // t = 56 s: Gold (60) is 4 s away of a 30 s gap.
    const hooks = almostThere({ seconds: 56, goal: null, balance: 0, missions: none });
    expect(hooks).toEqual([{ kind: 'medal', id: 'gold', remainingSec: 4, frac: 4 / 30 }]);
  });
  it('hides goals that are still far away', () => {
    expect(almostThere({ seconds: 1, goal: null, balance: 0, missions: none })).toEqual([]);
    expect(almostThere({
      seconds: 1, goal: { kind: 'workshop', id: 'magnet', level: 1, cost: 100 }, balance: 10, missions: none,
    })).toEqual([]);
  });
  it('shows an upgrade as stars-to-go, and as ready (frac 0) when affordable', () => {
    const near = almostThere({ seconds: 0, goal: { kind: 'workshop', id: 'magnet', level: 1, cost: 40 }, balance: 28, missions: none });
    expect(near).toEqual([{ kind: 'workshop', id: 'magnet', need: 12, frac: 12 / 40 }]);
    const ready = almostThere({ seconds: 0, goal: { kind: 'skin', id: 'orb', level: 0, cost: 60 }, balance: 70, missions: none });
    expect(ready).toEqual([{ kind: 'skin', id: 'orb', need: 0, frac: 0 }]);
  });
  it('shows an active mission by remaining count and skips finished ones', () => {
    const m: Mission[] = [
      { id: 'nearMiss', tier: 1, progress: 8 }, // target 10 -> 2 to go
      { id: 'runs', tier: 1, progress: 3 }, // target 3 -> complete, skipped
    ];
    expect(almostThere({ seconds: 0, goal: null, balance: 0, missions: m })).toEqual([
      { kind: 'mission', id: 'nearMiss', remaining: 2, frac: 0.2 },
    ]);
  });
  it('caps at three lines, closest first, stable on ties', () => {
    const hooks = almostThere({
      seconds: 56,
      goal: { kind: 'workshop', id: 'luck', level: 2, cost: 100 },
      balance: 90,
      missions: [
        { id: 'nearMiss', tier: 1, progress: 8 },
        { id: 'starsTotal', tier: 1, progress: 4 },
      ],
    });
    expect(hooks).toHaveLength(3);
    const fr = hooks.map((h) => h.frac);
    expect([...fr].sort((a, b) => a - b)).toEqual(fr);
    expect(hooks.map((h) => h.kind)).toEqual(['workshop', 'medal', 'mission']);
  });
  it('is safe on NaN and negative input', () => {
    expect(almostThere({ seconds: Number.NaN, goal: null, balance: -5, missions: none })).toEqual([]);
  });
});

describe('hookLine', () => {
  const t = (k: string): string => ({
    hookMedal: '{n} s to {medal}', hookCoins: '{n} star coins to {name}', hookReady: '{name} is ready to buy',
    hookMission: '{label} - {n} to go',
  } as Record<string, string>)[k] ?? k;
  it('formats each kind', () => {
    expect(hookLine(t, { kind: 'medal', id: 'gold', remainingSec: 4, frac: 0.13 }, 'Gold')).toBe('4 s to Gold');
    expect(hookLine(t, { kind: 'workshop', id: 'magnet', need: 12, frac: 0.3 }, 'Magnet')).toBe('12 star coins to Magnet');
    expect(hookLine(t, { kind: 'skin', id: 'orb', need: 0, frac: 0 }, 'Bubble')).toBe('Bubble is ready to buy');
    expect(hookLine(t, { kind: 'mission', id: 'nearMiss', remaining: 2, frac: 0.2 }, 'Graze 10 clouds')).toBe('Graze 10 clouds - 2 to go');
  });
});

describe('play again button', () => {
  it('meets touch-target minimums in both layouts', () => {
    expect(PLAY_AGAIN_SIZE.portrait.h).toBeGreaterThanOrEqual(88);
    expect(PLAY_AGAIN_SIZE.landscape.h).toBeGreaterThanOrEqual(72);
    expect(PLAY_AGAIN_SIZE.portrait.w).toBeGreaterThanOrEqual(320);
  });
});
```

**Requirements:**
- One behavior (selection + ranking + format); real code; the mission ids and targets (`nearMiss` tier 1 = 10, `runs` tier 1 = 3) come from `src/missions.ts:6-15`.

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/almostThere.test.ts`

Confirm: fails with the missing-module error (feature absent), not a typo.

**Test passes?** Fix test. **Test errors?** Fix until it fails correctly.

**GREEN - Minimal Code**
```ts
// games/dodge-drop/src/almostThere.ts  (NEW)
import { nextGoal } from './goalBar.ts';
import type { MedalId } from './medals.ts';
import { missionTarget, type Mission, type MissionId } from './missions.ts';
import type { Goal } from './settle.ts';

export type Hook =
  | { kind: 'medal'; id: MedalId; remainingSec: number; frac: number }
  | { kind: 'workshop' | 'skin'; id: string; need: number; frac: number }
  | { kind: 'mission'; id: MissionId; remaining: number; frac: number };

export const MAX_HOOKS = 3;
/** A goal is a hook only when at most this share of its gap is still missing. */
export const CLOSE_FRAC = 0.5;
export const PLAY_AGAIN_SIZE = { portrait: { w: 360, h: 88 }, landscape: { w: 320, h: 72 } } as const;

export interface HookInput {
  /** Run clock in seconds (same clock as `nextGoal` / `medalsReached`). */
  seconds: number;
  goal: Goal | null;
  /** Star-coin balance after this run. */
  balance: number;
  /** Active missions after `applyRun` (progress already includes this run). */
  missions: readonly Mission[];
}

const ORDER: Record<Hook['kind'], number> = { medal: 0, mission: 1, workshop: 2, skin: 3 };

export function almostThere(i: HookInput): Hook[] {
  const out: Hook[] = [];
  const g = nextGoal(i.seconds, 0);
  if (g.kind === 'medal') {
    const frac = (g.targetSec - Math.max(0, Number.isFinite(i.seconds) ? i.seconds : 0)) / (g.targetSec - g.fromSec);
    if (frac <= CLOSE_FRAC) out.push({ kind: 'medal', id: g.id, remainingSec: g.remainingSec, frac });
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

function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ''));
}

/** `name` is the resolved display name: medal, upgrade, skin, or the mission label (text only, no n/t suffix). */
export function hookLine(t: (key: string) => string, h: Hook, name: string): string {
  switch (h.kind) {
    case 'medal': return fill(t('hookMedal'), { n: h.remainingSec, medal: name });
    case 'mission': return fill(t('hookMission'), { label: name, n: h.remaining });
    default: return h.need <= 0 ? fill(t('hookReady'), { name }) : fill(t('hookCoins'), { n: h.need, name });
  }
}
```
**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/almostThere.test.ts && npm run typecheck`

Confirm: passes, pristine.

**Test fails?** Fix code, not test.

**REFACTOR - Clean Up**
- Share `fill` with `results.ts` by exporting it from `almostThere.ts` (remove the private copy in `results.ts` in Task 8).

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/almostThere.test.ts games/dodge-drop/src/goalBar.test.ts games/dodge-drop/src/missions.test.ts`

Confirm: green, pristine.

**COMMIT**
Run:
`git add games/dodge-drop/src/almostThere.ts games/dodge-drop/src/almostThere.test.ts && git commit -m "feat(dodge-drop): ✨ almost-there hook ranking for the results screen"` (append the trailer).

#### Task 7: Hook strings in en + zh-TW
**Goal:** Prove every hook string exists in both languages and formats without leftover braces.

**Files:**
- Modify: `games/dodge-drop/src/strings.ts`
- Test: `games/dodge-drop/src/strings.test.ts`

**RED - Write Failing Test** (append; add `import { hookLine } from './almostThere.ts';`)
```ts
describe('almost-there hook strings', () => {
  it('exist in both languages and format cleanly', () => {
    for (const loc of ['en', 'zh-TW']) {
      const t = createI18n(strings, loc);
      for (const k of ['hookMedal', 'hookCoins', 'hookReady', 'hookMission', 'playAgain']) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
      const lines = [
        hookLine(t, { kind: 'medal', id: 'gold', remainingSec: 4, frac: 0.1 }, 'X'),
        hookLine(t, { kind: 'workshop', id: 'magnet', need: 12, frac: 0.3 }, 'X'),
        hookLine(t, { kind: 'skin', id: 'orb', need: 0, frac: 0 }, 'X'),
        hookLine(t, { kind: 'mission', id: 'nearMiss', remaining: 2, frac: 0.2 }, 'X'),
      ];
      for (const l of lines) { expect(l).not.toContain('{'); expect(l).toContain('X'); }
    }
  });
});
```

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts`

Confirm: fails because `hookMedal` etc. are undefined (strings missing).

**GREEN - Minimal Code** (add to both blocks of `strings.ts`)
- en: `hookMedal: '{n} s to {medal}'`, `hookCoins: '{n} star coins to {name}'`, `hookReady: '{name} is ready to buy'`, `hookMission: '{label} - {n} to go'`, `playAgain: 'Play again'`.
- zh-TW: `hookMedal: '再 {n} 秒拿{medal}'`, `hookCoins: '再 {n} 星幣買{name}'`, `hookReady: '可以買{name}了'`, `hookMission: '{label}，還差 {n}'`, `playAgain: '再玩一次'`.
(`{medal}` is resolved by the caller via `medal.<id>`, which already exists, `src/strings.ts:73` area.)

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts && npm run typecheck`

Confirm: pass, equal-keys test green, pristine.

**REFACTOR - Clean Up**
- Group the new keys next to `goalMore` / `goalReady`. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts`

Confirm: green.

**COMMIT**
Run:
`git add games/dodge-drop/src/strings.ts games/dodge-drop/src/strings.test.ts && git commit -m "feat(dodge-drop): ✨ almost-there hook and Play again strings (en + zh-TW)"` (append the trailer).

#### Task 8: Render hooks and the Play again button on results (both layouts)
**Exception Type:** Rendering-only (Phaser layout) plus a tiny opt-in kit flag. **EXCEPTION — needs owner approval.** The ranking logic is covered by Tasks 6-7; layout and tap behaviour are verified by screenshot and the existing results e2e.
**User Approval:** PENDING.
**Files:**
- Modify: `games/dodge-drop/src/results.ts` (call `almostThere`, render lines, add button, expose `hooks` in `__dd.results`)
- Modify: `packages/game-kit/src/defineGame.ts` (add optional `resultsOwnsRetryHint?: boolean` to the game definition, next to `results?` at line 38)
- Modify: `packages/game-kit/src/scenes/GameOverScene.ts` (skip the "Tap anywhere to retry" text at line 226 when the flag is true; everything else, including Home and Space / Enter / pointer retry at lines 243-250, is unchanged)
- Modify: `games/dodge-drop/src/main.ts` (set `resultsOwnsRetryHint: true` in the game definition)
- Modify: `e2e/dodge-drop.spec.ts` (extend the existing results assertion near line 154 to check `__dd.results.hooks`)

**Implementation**
- After `settleRun`, compute `hooks = almostThere({ seconds: run.clock, goal: settled.goal, balance: settled.goalTo, missions: settled.missions.state.active })`. Names: medal `kit.t('medal.'+id)`, upgrade `kit.t('upgrade.'+id)`, skin `kit.t('skin.'+id)`, mission `missionLabel`-style text via `kit.t('mission.'+id)` with `{t}` replaced (reuse the `parts` logic from `src/missionLabel.ts` without the `n/t` suffix: export a small `missionText(template, m)` there with its own one-line test in `missionLabel.test.ts` if exported).
- Hook lines: at most 3, 26 px bold (`style(kit, 26, ...)`), the first (closest) line in `theme.accent`, replacing the current single "goal" text/bar block only where it duplicates the same upgrade (keep the animated coin bar; it is the existing behaviour). Keep the existing headline at `top + 20` (`resultNext` string) because `e2e` and users know it; do not remove `resultNext`.
- Play again button: `addButton(scene, cx, y, kit.t('playAgain'), { width: PLAY_AGAIN_SIZE[mode].w, height: PLAY_AGAIN_SIZE[mode].h, fill: theme.accent, textColor: 0x1a1033, fontSize: 36, onClick: () => { void kit.retry(); } })`. It occupies the slot of the kit hint (about 0.82 H portrait, `y(0.82, 0.76)` in `GameOverScene.ts:226`), which is why the hint is suppressed by the new flag. Add a gentle pulse tween (scale 1 to 1.04) so it stays the obvious default. Space / Enter / tap-anywhere still retry through the kit (`consumeButtonTap` prevents double retry because `addButton` marks the tap).
- Vertical budget (portrait, 1280 high, `top` = 640): headline 660, rank-up row, hook lines 3 x 36 px starting at about 730, coin bar, optional x2 button, boost bar (`0.745 H` = 954), Play again (about 1050), Home (`0.91 H`). If the three lines do not fit above the boost bar, reduce line spacing to 32 px and move the x2 button beside the bar; never reduce the Play again height below the minimum. In landscape use `ctx.cx` / `ctx.landscape` column, boost bar at `top + 330` (existing), hook lines at `top + 150..`, Play again at the old hint position.
- Expose `__dd.results.hooks = hooks.map((h) => ({ kind: h.kind, id: h.id }))` under `__GK_TEST_HOOKS__` (existing block at `src/results.ts:96`).

**e2e assertion** (add to `e2e/dodge-drop.spec.ts` where `__dd.results` is read, line 154-155): `expect(Array.isArray(r.hooks)).toBe(true); expect(r.hooks.length).toBeLessThanOrEqual(3);` extending the local `Dd` type with `hooks?: { kind: string; id: string }[]`.

**Verification**
Run: `npm run typecheck && npm test && npm run test:smoke`

Then screenshot review in portrait (720x1280) and landscape (1920x1080 and 800x450): hook lines readable, no overlap with the x2 button, boost bar, Play again, Home; Play again is the most prominent control; pressing Space, Enter, tapping anywhere and tapping the button each start exactly one new run. Check other games' results screens are unchanged (flag absent): run `npx playwright test e2e/smoke.spec.ts e2e/results.spec.ts`.

Confirm:
- All suites green, smoke green, no console errors, output pristine.
- Screenshots show no overlap in either layout.

**COMMIT**
Run:
`git add games/dodge-drop/src/results.ts games/dodge-drop/src/main.ts packages/game-kit/src/defineGame.ts packages/game-kit/src/scenes/GameOverScene.ts e2e/dodge-drop.spec.ts && git commit -m "feat(dodge-drop): ✨ results show up to three almost-there hooks and a big Play again button"` (append the trailer).

---

### Phase C: Minimal zone breakthrough (3 sky zones)

#### Task 9: Pure zone model (`zones.ts`)
**Goal:** Prove zones start at 0 / 60 / 120 s, align with Gold and Overdrive, have distinct looks, and provide a deterministic hash roll.

**Files:**
- Create: `games/dodge-drop/src/zones.ts` (NEW file)
- Test: `games/dodge-drop/src/zones.test.ts` (NEW file)

**RED - Write Failing Test**
```ts
// games/dodge-drop/src/zones.test.ts
import { describe, expect, it } from 'vitest';
import { OVERDRIVE_T } from './difficulty.ts';
import { medalSeconds } from './medals.ts';
import { ZONE_LOOK, ZONE_STARTS, zoneAt, zoneRoll } from './zones.ts';

describe('zones', () => {
  it('start at 0 / 60 / 120 s, matching the Gold medal and Overdrive', () => {
    expect([...ZONE_STARTS]).toEqual([0, 60, 120]);
    expect(ZONE_STARTS[1]).toBe(medalSeconds('gold'));
    expect(ZONE_STARTS[2]).toBe(OVERDRIVE_T);
  });
  it('zoneAt switches exactly on the boundary and is safe on bad input', () => {
    expect(zoneAt(0)).toBe(1);
    expect(zoneAt(59.999)).toBe(1);
    expect(zoneAt(60)).toBe(2);
    expect(zoneAt(119.999)).toBe(2);
    expect(zoneAt(120)).toBe(3);
    expect(zoneAt(900)).toBe(3);
    expect(zoneAt(Number.NaN)).toBe(1);
    expect(zoneAt(-5)).toBe(1);
  });
  it('each zone has a distinct tint; zone 1 has no overlay', () => {
    expect(ZONE_LOOK[1].tintAlpha).toBe(0);
    expect(ZONE_LOOK[2].tint).not.toBe(ZONE_LOOK[3].tint);
    expect(ZONE_LOOK[2].tintAlpha).toBeGreaterThan(0);
    expect(ZONE_LOOK[3].tintAlpha).toBeGreaterThan(0);
    expect(ZONE_LOOK[3].tintAlpha).toBeLessThanOrEqual(0.25); // never obscure clouds
  });
  it('zoneRoll is deterministic, in [0,1) and roughly uniform', () => {
    expect(zoneRoll(61.234, 1)).toBe(zoneRoll(61.234, 1));
    expect(zoneRoll(61.234, 1)).not.toBe(zoneRoll(61.234, 2));
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const r = zoneRoll(60 + i * 0.137, 7);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      sum += r;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });
});
```

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/zones.test.ts`

Confirm: fails with the missing-module error.

**GREEN - Minimal Code**
```ts
// games/dodge-drop/src/zones.ts  (NEW)
import { OVERDRIVE_T } from './difficulty.ts';

export type ZoneId = 1 | 2 | 3;
/** Zone 2 = the Gold medal (60 s); zone 3 = Overdrive / Neon medal (OVERDRIVE_T). zones.test.ts keeps them aligned. */
export const ZONE_STARTS: readonly [number, number, number] = [0, 60, OVERDRIVE_T];

export function zoneAt(t: number): ZoneId {
  if (!Number.isFinite(t)) return 1;
  if (t >= ZONE_STARTS[2]) return 3;
  if (t >= ZONE_STARTS[1]) return 2;
  return 1;
}

export interface ZoneLook { tint: number; tintAlpha: number }
export const ZONE_LOOK: Record<ZoneId, ZoneLook> = {
  1: { tint: 0x000000, tintAlpha: 0 },
  2: { tint: 0xff4fa3, tintAlpha: 0.12 }, // dusk magenta
  3: { tint: 0x3a6bff, tintAlpha: 0.18 }, // thunder blue
};

/**
 * Deterministic pseudo-random number in [0, 1) from a spawn time and a salt. Pure: it never touches the seeded run
 * RNG stream, and the spawn times themselves come from that seeded stream, so the same seed gives the same zone clouds.
 */
export function zoneRoll(at: number, salt: number): number {
  let h = (Math.round(at * 1000) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
```

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/zones.test.ts && npm run typecheck`

Confirm: passes, pristine.

**REFACTOR - Clean Up**
- None needed beyond naming; keep `ZONE_LOOK` the single place for colours.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/zones.test.ts games/dodge-drop/src/medals.test.ts games/dodge-drop/src/difficulty.test.ts`

Confirm: green.

**COMMIT**
Run:
`git add games/dodge-drop/src/zones.ts games/dodge-drop/src/zones.test.ts && git commit -m "feat(dodge-drop): ✨ sky zone model (60 s and 120 s) with deterministic roll"` (append the trailer).

#### Task 10: Fairness validator understands sideways drift
**Goal:** Prove `firstDeadEnd` treats a drifting cloud conservatively (its envelope widens by the drift amplitude), so a way through is still guaranteed, and the scheduler carries the new spawn fields through `planUntil` and `inject`.

**Files:**
- Modify: `games/dodge-drop/src/waves.ts` (extend `Spawn` at lines 4-10: `drift?: { amp: number; hz: number; phase: number }; bolt?: boolean;`)
- Modify: `games/dodge-drop/src/fairness.ts` (line `const half = ...` inside `firstDeadEnd`)
- Modify: `games/dodge-drop/src/schedule.ts` (`planUntil` output object and `inject` committed object copy only `at,x,w,h,speedMul` today)
- Test: `games/dodge-drop/src/fairness.test.ts`

**RED - Write Failing Test** (append to `fairness.test.ts`; imports `firstDeadEnd` already exist there)
```ts
describe('drifting clouds', () => {
  // Two 360 px clouds leave a ~40 px corridor at x 370..410 (hit scale 0.9, half = w*0.45 + 22.4 + 6 = 190.4).
  const left = { at: 0, x: 180, w: 360, h: 40, speedMul: 1 };
  const right = { at: 0, x: 601, w: 360, h: 40, speedMul: 1 };
  it('the static corridor is survivable', () => {
    expect(firstDeadEnd([left, right], 720, 0, 10)).toBeNull();
  });
  it('the same corridor with sideways drift is treated as closed (conservative envelope)', () => {
    const d = { amp: 36, hz: 0.4, phase: 0 };
    expect(firstDeadEnd([{ ...left, drift: d }, { ...right, drift: d }], 720, 0, 10)).not.toBeNull();
  });
  it('a small drift on a block with room to spare does not close the field', () => {
    const d = { amp: 36, hz: 0.4, phase: 0 };
    expect(firstDeadEnd([{ ...left, drift: d }], 720, 0, 10)).toBeNull();
  });
});
```
And append to `schedule.test.ts`:
```ts
describe('spawn fields survive planUntil and inject', () => {
  it('inject keeps drift and bolt on committed spawns (validated against them later)', () => {
    const s = new SpawnScheduler(mulberry32(1), W, true);
    s.planUntil(1);
    const ok = s.inject({ at: 3, x: 100, w: 60, h: 40, speedMul: 1, drift: { amp: 36, hz: 0.4, phase: 0 } });
    expect(typeof ok).toBe('boolean');
  });
});
```
(The second test is a smoke guard; the decisive carry-through assertion is the property test in Task 11.)

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/fairness.test.ts games/dodge-drop/src/schedule.test.ts`

Confirm:
- The type check in vitest passes through esbuild (no type errors at runtime), and "closed (conservative envelope)" fails because `firstDeadEnd` returns null (drift ignored). If the static-corridor test also fails, adjust `right.x` so the corridor is survivable (the intended RED is the drift test only); PLAYER_Y / fall speed decide timing, so keep `toT = 10`.

**Test passes?** Fix test geometry. **Test errors?** Fix until RED is exactly the drift assertion.

**GREEN - Minimal Code**
```ts
// waves.ts
export interface Spawn {
  at: number; x: number; w: number; h: number; speedMul: number;
  /** Zone 2+: the cloud sways sideways by `amp` px at `hz` Hz (phase in radians). */
  drift?: { amp: number; hz: number; phase: number };
  /** Zone 3: a narrow tall "thunder column" (still just a w x h hit box). */
  bolt?: boolean;
}
```
```ts
// fairness.ts, inside the spawns loop
const half = (s.w * HIT_SCALE) / 2 + PLAYER_HITBOX_W / 2 + SAFETY + (s.drift?.amp ?? 0);
```
```ts
// schedule.ts: planUntil and inject copy the optional fields
out.push({ at: e.at, x: e.x, w: e.w, h: e.h, speedMul: e.speedMul, drift: e.drift, bolt: e.bolt });
this.committed.push({ at: sp.at, x: sp.x, w: sp.w, h: sp.h, speedMul: sp.speedMul, drift: sp.drift, bolt: sp.bolt });
```
Because `drift` / `bolt` are optional and `undefined` when unused, existing `toEqual` expectations still hold (vitest `toEqual` ignores undefined properties); if an existing test uses `toStrictEqual`, only set the keys when defined.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/fairness.test.ts games/dodge-drop/src/schedule.test.ts games/dodge-drop/src/waves.test.ts && npm run typecheck`

Confirm: all pass; the existing 300-seed property test still passes unchanged (no drift is generated yet); pristine.

**REFACTOR - Clean Up**
- Extract a tiny `copySpawn(e)` helper in `schedule.ts` used by both places. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src`

Confirm: green.

**COMMIT**
Run:
`git add games/dodge-drop/src/waves.ts games/dodge-drop/src/fairness.ts games/dodge-drop/src/fairness.test.ts games/dodge-drop/src/schedule.ts games/dodge-drop/src/schedule.test.ts && git commit -m "feat(dodge-drop): ✨ fairness validator widens drifting clouds, scheduler carries drift and bolt"` (append the trailer).

#### Task 11: Zone cloud transform (drift in zone 2+, thunder columns in zone 3) inside the scheduler
**Goal:** Prove zone behaviours are deterministic, never add spawns (late-density cap untouched), skip walls, and keep every seed survivable up to 240 s at every start tier.

**Files:**
- Create: `games/dodge-drop/src/zoneCloud.ts` (NEW file)
- Test: `games/dodge-drop/src/zoneCloud.test.ts` (NEW file)
- Modify: `games/dodge-drop/src/schedule.ts` (`DifficultyOptions` gets `zones?: boolean`; `planOne` applies the transform to `fresh` before `prune`)
- Modify: `games/dodge-drop/src/schedule.test.ts` (property tests)

**RED - Write Failing Test**
```ts
// games/dodge-drop/src/zoneCloud.test.ts
import { describe, expect, it } from 'vitest';
import { BOLT_H, BOLT_W, DRIFT_AMP, applyZoneBehaviour } from './zoneCloud.ts';
import type { Spawn } from './waves.ts';

const mk = (n: number, t0: number): Spawn[] =>
  Array.from({ length: n }, (_, i) => ({ at: t0 + i * 0.37, x: 200 + (i % 5) * 80, w: 100, h: 40, speedMul: 1 }));

describe('applyZoneBehaviour', () => {
  it('does nothing in zone 1', () => {
    const src = mk(200, 5);
    expect(applyZoneBehaviour(src, false)).toEqual(src);
  });
  it('never adds or removes spawns and keeps times', () => {
    for (const t0 of [60, 125]) {
      const src = mk(300, t0);
      const out = applyZoneBehaviour(src, false);
      expect(out).toHaveLength(src.length);
      expect(out.map((s) => s.at)).toEqual(src.map((s) => s.at));
    }
  });
  it('zone 2 gives some clouds a bounded sideways drift and no bolts', () => {
    const out = applyZoneBehaviour(mk(400, 60), false);
    const drifting = out.filter((s) => s.drift);
    expect(drifting.length).toBeGreaterThan(40);
    expect(drifting.length).toBeLessThan(160);
    expect(out.some((s) => s.bolt)).toBe(false);
    for (const s of drifting) {
      expect(s.drift!.amp).toBe(DRIFT_AMP);
      expect(s.drift!.phase).toBeGreaterThanOrEqual(0);
      expect(s.drift!.phase).toBeLessThan(Math.PI * 2);
    }
  });
  it('zone 3 adds some narrow tall thunder columns (no drift on them)', () => {
    const out = applyZoneBehaviour(mk(400, 125), false);
    const bolts = out.filter((s) => s.bolt);
    expect(bolts.length).toBeGreaterThan(15);
    for (const b of bolts) { expect(b.w).toBe(BOLT_W); expect(b.h).toBe(BOLT_H); expect(b.drift).toBeUndefined(); }
  });
  it('is deterministic and leaves wall rows untouched', () => {
    const src = mk(100, 70);
    expect(applyZoneBehaviour(src, false)).toEqual(applyZoneBehaviour(src, false));
    expect(applyZoneBehaviour(src, true)).toEqual(src);
  });
  it('does not mutate its input', () => {
    const src = mk(50, 70);
    const copy = JSON.parse(JSON.stringify(src));
    applyZoneBehaviour(src, false);
    expect(src).toEqual(copy);
  });
});
```
Append to `schedule.test.ts` (uses the file's existing `W`, `SEEDS`, `badSeeds`, `mulberry32`, `SpawnScheduler`):
```ts
describe('zone clouds (drift from 60 s, thunder columns from 120 s)', () => {
  it('leave a survivable path for every seed up to 240 s, default start', async () => {
    expect(await badSeeds(SEEDS, { zones: true } as never, 240)).toEqual([]);
  });
  it('leave a survivable path for every seed from the Gold start tier (startT 60)', async () => {
    expect(await badSeeds(SEEDS, { startT: 60, zones: true } as never, 240)).toEqual([]);
  });
  it('same seed gives identical zone clouds', () => {
    const a = new SpawnScheduler(mulberry32(5), W, true).planUntil(200);
    const b = new SpawnScheduler(mulberry32(5), W, true).planUntil(200);
    expect(a).toEqual(b);
    expect(a.some((s) => s.drift)).toBe(true);
    expect(a.some((s) => s.bolt)).toBe(true);
  });
  it('late-density cap: with pruning off, zones on and off plan the same number of spawns', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const on = new SpawnScheduler(mulberry32(seed), W, false, { zones: true }).planUntil(240);
      const off = new SpawnScheduler(mulberry32(seed), W, false, { zones: false }).planUntil(240);
      expect(on.length).toBe(off.length);
    }
  });
});
```

**Requirements:**
- One behavior per `it`; real code; property-test strength follows `PROPERTY_SEEDS` (default 300).

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/zoneCloud.test.ts games/dodge-drop/src/schedule.test.ts`

Confirm:
- `zoneCloud.test.ts` fails with the missing-module error; the new schedule tests fail on `a.some((s) => s.drift)` being false and on the unknown `zones` option behaviour (feature missing). The two survivability property tests pass vacuously at this point; that is expected and they become meaningful after GREEN.

**Test passes?** The survivability tests passing now is expected (no zone clouds yet); the determinism/`some(drift)` test must fail.

**GREEN - Minimal Code**
```ts
// games/dodge-drop/src/zoneCloud.ts  (NEW)
import type { Spawn } from './waves.ts';
import { zoneAt, zoneRoll } from './zones.ts';

export const DRIFT_AMP = 36;
export const DRIFT_HZ = 0.4;
export const DRIFT_SHARE = 0.25;
export const BOLT_W = 36;
export const BOLT_H = 200;
export const BOLT_SHARE = 0.12;
/** Wider clouds are left alone: they anchor the rows' gaps. */
const MAX_W = 200;

/**
 * Zone 2+: some single clouds sway sideways. Zone 3: some become narrow tall thunder columns (the existing warning
 * chevron telegraphs every block). It only CONVERTS spawns, never adds or removes any, so the late-density cap is
 * untouched, and it runs before the fairness prune so the validator sees the final shapes.
 */
export function applyZoneBehaviour(spawns: readonly Spawn[], isWall: boolean): Spawn[] {
  if (isWall) return spawns.map((s) => ({ ...s }));
  return spawns.map((s) => {
    const z = zoneAt(s.at);
    if (z < 2 || s.w > MAX_W) return { ...s };
    if (z === 3 && zoneRoll(s.at, 3) < BOLT_SHARE) return { ...s, w: BOLT_W, h: BOLT_H, bolt: true };
    if (zoneRoll(s.at, 1) < DRIFT_SHARE) {
      return { ...s, drift: { amp: DRIFT_AMP, hz: DRIFT_HZ, phase: zoneRoll(s.at, 2) * Math.PI * 2 } };
    }
    return { ...s };
  });
}
```
```ts
// schedule.ts
// DifficultyOptions: add `zones?: boolean;`   (default true; tests switch it off to compare counts)
// planOne(): replace the `fresh` construction with
let fresh: Entry[] = plan.spawns.map((sp) => ({ ...sp, at: this.planEnd + sp.at, wall: isWall }));
if (this.opts.zones !== false) {
  const z = applyZoneBehaviour(fresh, isWall);
  fresh = fresh.map((e, i) => ({ ...z[i]!, wall: e.wall }));
}
```
(import `applyZoneBehaviour` from `./zoneCloud.ts`). Because `prune` removes only non-wall entries from `this.buffer` and the `fresh` entries are the same objects pushed into the buffer, push the converted `fresh` into the buffer exactly as the original code did (`this.buffer.push(...fresh)` then `prune(fresh)`).

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/zoneCloud.test.ts games/dodge-drop/src/schedule.test.ts games/dodge-drop/src/fairness.test.ts && PROPERTY_SEEDS=300 npx vitest run games/dodge-drop/src/schedule.test.ts && npm run typecheck`

Confirm:
- All pass at 300 seeds. If a seed fails the survivability test, do NOT weaken the test: lower `DRIFT_SHARE` / `BOLT_SHARE`, or lower `DRIFT_AMP`, or let `prune` drop the offending cloud (it already does for non-walls); re-run until green.
- Output pristine.

**Test fails?** Fix code (shares/amplitude), not test.

**REFACTOR - Clean Up**
- Move the share/amplitude constants into one block with a comment on why they are conservative. No behavior change.

**Verify GREEN - Stay Green After Refactor**
Run: `PROPERTY_SEEDS=300 npx vitest run games/dodge-drop/src`

Confirm: whole dodge-drop suite green at nightly strength.

**COMMIT**
Run:
`git add games/dodge-drop/src/zoneCloud.ts games/dodge-drop/src/zoneCloud.test.ts games/dodge-drop/src/schedule.ts games/dodge-drop/src/schedule.test.ts && git commit -m "feat(dodge-drop): ✨ zone clouds: sideways drift from 60 s, thunder columns from 120 s, fairness kept"` (append the trailer).

#### Task 12: Zone music lift and zone banner timing (pure parts)
**Goal:** Prove the zone-2 music lift stays under the tempo ceiling and the zone banner never overlaps an existing banner.

**Files:**
- Modify: `games/dodge-drop/src/musicTempo.ts` (`musicRate(clock, zone = 1)`)
- Modify: `games/dodge-drop/src/musicTempo.test.ts`
- Modify: `games/dodge-drop/src/toastSlot.ts` (`zoneBannerWindow`)
- Modify: `games/dodge-drop/src/toastSlot.test.ts`

Music choice (no new audio): zone 2 keeps the 150 BPM run loop but steps its playback rate up by 0.02 and forces the full 4-layer arrangement; zone 3 is already the Overdrive loop (`musicMode()` returns `'overdrive'` from `OVERDRIVE_T`, `src/PlayScene.ts:1032-1037`), so its "music change" is the existing Overdrive switch, aligned with the zone start.

**RED - Write Failing Test**
```ts
// musicTempo.test.ts (append)
import { ZONE2_RATE_BUMP } from './musicTempo.ts';
describe('zone music lift', () => {
  it('zone 2 plays slightly faster than zone 1 at the same clock, never above the ceiling', () => {
    expect(musicRate(80, 2)).toBeGreaterThan(musicRate(80, 1));
    expect(ZONE2_RATE_BUMP).toBeCloseTo(0.02, 5);
    for (let t = 0; t <= 600; t += 5) for (const z of [1, 2, 3] as const) expect(musicRate(t, z)).toBeLessThanOrEqual(1.1 + 1e-9);
  });
  it('zone 1 is unchanged (default argument)', () => {
    expect(musicRate(30)).toBe(musicRate(30, 1));
  });
});
// toastSlot.test.ts (append)
import { zoneBannerWindow } from './toastSlot.ts';
describe('zoneBannerWindow', () => {
  it('shows at the zone start when nothing else is on screen', () => {
    expect(zoneBannerWindow(60, 0)).toEqual({ from: 60, to: 62 });
  });
  it('waits for a banner that is still showing (tier start, RUSH, OVERDRIVE)', () => {
    expect(zoneBannerWindow(120, 121.5)).toEqual({ from: 121.5, to: 123.5 });
  });
});
```

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/musicTempo.test.ts games/dodge-drop/src/toastSlot.test.ts`

Confirm: fails with `ZONE2_RATE_BUMP` / `zoneBannerWindow` not exported (feature missing).

**GREEN - Minimal Code**
```ts
// musicTempo.ts
export const ZONE2_RATE_BUMP = 0.02;
export function musicRate(clock: number, zone: 1 | 2 | 3 = 1): number {
  const r = 1 + RAMP * Math.min(1, Math.max(0, clock) / OVERDRIVE_T) + (zone === 2 ? ZONE2_RATE_BUMP : 0);
  return Math.round(r / STEP) * STEP;
}
```
(zone 2 ends at 120 s where the ramp is 1.07 at most, so the sum is at most 1.09 plus rounding; the existing `MUSIC_RATE_MAX <= 1.1` assertion stays valid.)
```ts
// toastSlot.ts
/** On-screen window of a zone banner: at the zone start, or right after the banner currently showing. */
export function zoneBannerWindow(zoneStart: number, blockedUntil: number): { from: number; to: number } {
  const from = Math.max(zoneStart, blockedUntil);
  return { from, to: from + 2 };
}
```

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/musicTempo.test.ts games/dodge-drop/src/toastSlot.test.ts && npm run typecheck`

Confirm: pass; existing tempo tests still green; pristine.

**REFACTOR - Clean Up**
- None beyond docs on the constants.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src`

Confirm: green.

**COMMIT**
Run:
`git add games/dodge-drop/src/musicTempo.ts games/dodge-drop/src/musicTempo.test.ts games/dodge-drop/src/toastSlot.ts games/dodge-drop/src/toastSlot.test.ts && git commit -m "feat(dodge-drop): ✨ zone 2 music lift and non-overlapping zone banner window"` (append the trailer).

#### Task 13: Zone strings (en + zh-TW)
**Goal:** Prove the zone banner strings exist in both languages.

**Files:**
- Modify: `games/dodge-drop/src/strings.ts`
- Test: `games/dodge-drop/src/strings.test.ts`

**RED - Write Failing Test** (append)
```ts
it('zone banner strings exist in both languages', () => {
  for (const loc of ['en', 'zh-TW']) {
    for (const k of ['zoneBanner', 'zone.2.name', 'zone.3.name']) expect(strings[loc]![k], `${loc} ${k}`).toBeTruthy();
    expect(strings[loc]!.zoneBanner).toContain('{n}');
  }
});
```

**Verify RED - Watch It Fail**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts`

Confirm: fails (keys undefined).

**GREEN - Minimal Code**
- en: `zoneBanner: 'ZONE {n}'`, `'zone.2.name': 'Dusk Drift'`, `'zone.3.name': 'Thunder Deep'`.
- zh-TW: `zoneBanner: '第 {n} 區'`, `'zone.2.name': '黃昏漂流'`, `'zone.3.name': '雷霆深空'`.

**Verify GREEN - Watch It Pass**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts`

Confirm: passes incl. equal-keys test; pristine.

**REFACTOR - Clean Up**
- Place next to `rush` / `overdrive` banner strings.

**Verify GREEN - Stay Green After Refactor**
Run: `npx vitest run games/dodge-drop/src/strings.test.ts && npm run typecheck`

Confirm: green.

**COMMIT**
Run:
`git add games/dodge-drop/src/strings.ts games/dodge-drop/src/strings.test.ts && git commit -m "feat(dodge-drop): ✨ zone banner strings (en + zh-TW)"` (append the trailer).

#### Task 14: Render zones in the run (tint, banner, music wiring, drift and thunder-column visuals)
**Exception Type:** Rendering-only (Phaser scene wiring). **EXCEPTION — needs owner approval.** All decisions (zone boundaries, shares, music rate, banner window, fairness) are covered by Tasks 9-13; this task only draws them.
**User Approval:** PENDING.
**Files:**
- Modify: `games/dodge-drop/src/PlayScene.ts`
- Modify: `games/dodge-drop/src/playArt.ts` (new `boltTexture(scene, w, h)`)
- Test (existing, must stay green): `games/dodge-drop/src` suite, `e2e/dodge-drop.spec.ts`

**Implementation**
- Pending / block data: extend `Pending` (`src/PlayScene.ts:60-70`) and the block record with `drift?`, `bolt?`, `baseX`, `age`. In `schedule()` (line 842) copy `sp.drift` and `sp.bolt` into the pending entry; in `spawnBlock` (line 897) set `b.baseX = p.x`, `b.drift = p.drift`, `b.age = late`, and pick `boltTexture` for `p.bolt` (`blockTexture` otherwise; the edible texture in Chomp stays `edibleBlockTexture(w, h, ...)`, which already accepts any size). The aimed anti-camp block (line 882) is unaffected.
- Per-frame update (where blocks advance, near `b.y +=` in the update loop): if `b.drift`, `b.age += dt; b.x = clamp(b.baseX + amp * Math.sin(2 * PI * hz * b.age + phase), b.w / 2, W - b.w / 2)` before the hit test, so collisions use the drawn position. Clamping only shrinks the swept area, which the validator already over-covers.
- Thunder column visual (`boltTexture`): a tall narrow dark storm column with a bright jagged lightning core (reuse `boltPoints` from `src/skyArt.ts:36`), inside its w x h box plus the same glow padding rule (`BLOCK_PAD`) as `blockTexture`. The existing telegraph chevron (`TELEGRAPH`, `acquireChev`) already warns before every block, including columns.
- Zone overlay: one full-field rectangle (depth just above the sky/grid, below blocks and the player), colour `ZONE_LOOK[zone].tint`, alpha tweened to `ZONE_LOOK[zone].tintAlpha` over 1.5 s when `zoneAt(this.t)` changes (and set instantly when a run starts in a later zone via a start tier). Reset in the run-restart block (`src/PlayScene.ts` lines 241-300).
- Banner: reuse the big centre banner style of `rushBanner` / `odBanner` (`src/PlayScene.ts:633-650`) as `zoneBanner` text `ZONE {n}` plus a smaller sub-line `zone.<n>.name`; window from `zoneBannerWindow(zoneStart, blockedUntil)` where `blockedUntil` is the max end of the tier-start banner (`graceBannerVisible`), the RUSH banner (`rushBannerUntil`) and the Overdrive banner (zone 3 starts exactly when "OVERDRIVE" shows). Register it in the banner list at lines 526-529 so pause and death hide it. Add a soft chime by reusing the existing `medal` sfx (no new audio).
- Music: `musicRate(this.t, zoneAt(this.t))` at `src/PlayScene.ts:1140`; `layerCount()` returns 4 when `zoneAt(this.t) >= 2` (full arrangement); mode switching is unchanged.
- Test hook: add `zone: zoneAt(this.t)` to the existing `__dd.stats()` object (used at `e2e/dodge-drop.spec.ts:168-277`) and add one e2e assertion using the existing `__dd.warp` helper (line 274): warp to 61 s and expect `stats().zone === 2`, warp to 121 s and expect `3`.

**Verification**
Run: `npm run typecheck && PROPERTY_SEEDS=100 npm test && npm run test:smoke`

Then manual/screenshot review (portrait + landscape): at 60 s the dusk tint fades in with a "ZONE 2 Dusk Drift" banner that does not overlap RUSH or tier banners; drifting clouds sway smoothly and hits match what is drawn; at 120 s "ZONE 3" appears after the OVERDRIVE banner, thunder columns show a chevron warning before arriving; a Gold-start run (startT 60) opens already in zone 2; zone 3 Chomp turns columns into edible clouds.

Confirm:
- All suites and smoke green; no console errors; screenshots archived for the owner.
- Output pristine.

**COMMIT**
Run:
`git add games/dodge-drop/src/PlayScene.ts games/dodge-drop/src/playArt.ts e2e/dodge-drop.spec.ts && git commit -m "feat(dodge-drop): ✨ sky zones at 60 s and 120 s: tint, banner, music lift, drifting clouds and thunder columns"` (append the trailer).

---

### Phase D: Release prep (v3.12.0)

#### Task 15: Bump version and update the resubmit notes and status
**Exception Type:** Configuration-only. **EXCEPTION — needs owner approval** (docs and config; no behaviour).
**User Approval:** PENDING.
**Files:**
- Modify: `games/dodge-drop/game.json` (`"version": "3.11.1"` to `"3.12.0"`; also update the `description` / `instructions` strings to mention the chubby planes, zones and the almost-there results if they currently contradict them; keep en and zh-TW in sync)
- Modify: `docs/specs/dodge-drop/v3-resubmit-notes.md` (title line, changelog entry `v3.12.0 - ...`, the "What changed since v2.8.4" bullets for planes per skin, Chomp look, zones and results hooks, the checklist items "Night-sky phase 2" ticked and "Update What changed" ticked)
- Modify: `docs/STATUS.md` (current version and next step, in the file's existing language)
- `package.json` version at repo root and `games/dodge-drop/package.json` (`0.1.0`) are NOT the game version; do not change them. (`grep -rln "3\.11\.1"` found the version only in `game.json`, the notes and `docs/STATUS.md`.)

**Implementation**
- Changelog line: `v3.12.0 - night-sky phase 2: a chubby round plane with an eye cockpit, one design per skin (names retitled), Chomp is the plane chewing, results show up to three "almost there" lines and a big Play again button, and the sky changes at 60 s (drifting clouds, dusk) and 120 s (thunder columns) with zone banners and a music lift.`

**Verification**
Run: `grep -rn "3\.11\.1" games/dodge-drop/game.json docs/specs/dodge-drop/v3-resubmit-notes.md docs/STATUS.md; npm run typecheck && PROPERTY_SEEDS=100 npm test`

Confirm:
- No stale 3.11.1 left except in historical changelog lines; tests green; JSON valid (`node -e "JSON.parse(require('fs').readFileSync('games/dodge-drop/game.json','utf8'))"`).
- Output pristine.

**COMMIT**
Run:
`git add games/dodge-drop/game.json docs/specs/dodge-drop/v3-resubmit-notes.md docs/STATUS.md && git commit -m "feat(dodge-drop): ✨ chubby planes, almost-there results hooks and sky zones, 3.12.0"` (append the trailer).

#### Task 16: Re-make store covers (and update the plane art in them)
**Exception Type:** Generated code (cover PNGs rendered from SVG sources). **EXCEPTION — needs owner approval.**
**User Approval:** PENDING.
**Files:**
- Modify: `games/dodge-drop/store/src/portrait.svg`, `games/dodge-drop/store/src/square.svg` (replace the old slim plane and storm-cloud art with the new chubby plane and, if present, a zone hint; originals only)
- Regenerate: `games/dodge-drop/store/portrait-800x1200.png`, `square-800x800.png`, `landscape-1920x1080.png` via the repo's cover script (`npm run covers`, `scripts/render-covers.ts`; read it first to see which inputs it uses for landscape, and note `games/dodge-drop/store/record.json`)

**Implementation:** redraw the plane in the SVGs using the cyan design coordinates from `src/planeDesigns.ts` (body ellipse, stubby wing ellipses, eye window), then run the cover script.

**Verification**
Run: `npm run covers` then open the three PNGs (Read tool) and `ls -l games/dodge-drop/store/`.

Confirm:
- Three covers exist at 800x1200, 800x800, 1920x1080, show the new chubby plane, are text-legible, no cropped art; owner reviews them.
- `git status` shows only the intended store files.

**COMMIT**
Run:
`git add games/dodge-drop/store && git commit -m "chore(dodge-drop): re-make store covers with the chubby plane, 3.12.0"` (append the trailer).

#### Task 17: Re-make store videos
**Exception Type:** Generated code (video output). **EXCEPTION — needs owner approval.**
**User Approval:** PENDING.
**Files:** `scripts/store-video.ts` (read-only), output `dist/store/dodge-drop/*.mp4` (gitignored build output; confirm with `git check-ignore dist`).

**Implementation:** build and capture from the final build: `npm run build:local && npm run store-video -- dodge-drop`.

**Verification**
Run: `npm run store-video -- dodge-drop && ls -l dist/store/dodge-drop/`

Confirm:
- MP4 files are produced, show a run reaching zone 2 (or the footage covers plane, zone change and results), no black frames; the owner reviews them.

**COMMIT**
No tracked files change if `dist/` is ignored; skip the commit and say so in the report. If the repo tracks a record file (for example `games/dodge-drop/store/record.json`), commit it with `git commit -m "chore(dodge-drop): store videos recorded for 3.12.0"` (append the trailer).

#### Task 18: Independent full verification at nightly strength
**Goal:** A fresh agent (never the author) proves the whole batch is green and records the evidence.

**Files:** none modified (report only; any fix goes back to the author as a new task).

**Procedure (dispatched by the commander to a fresh sonnet agent; the agent must not dispatch further):**
1. `npm run typecheck`
2. `PROPERTY_SEEDS=300 npm test`
3. `npm run test:smoke`
4. `npm run test:rwd` and `npm run test:site` (layouts and site pages)
5. `npm run build:portals` then `npm run test:portals` (CrazyGames package smoke); re-measure the portal build size and write it in the notes.
6. Report pass/fail counts and the actual command output tails. A command blocked by a permission gate means STOP and report BLOCKED; never substitute reading files for running it (AGENTS.md).

**Verification / Confirm:**
- Every command exits 0; zero skipped property seeds; the build size is within the CrazyGames initial-download guidance recorded in the notes.
- Findings are written into the "Resubmission checklist" of `docs/specs/dodge-drop/v3-resubmit-notes.md` by the commander (commit: `git commit -m "docs(dodge-drop): record 3.12.0 full verification and build size"` with the trailer).

#### Task 19: Deploy and confirm the live version (owner-gated)
**Goal:** The site serves 3.12.0 and the owner can play it before any CrazyGames step.

**Files:** none (process).

**Procedure:**
1. Push (batched): `git push origin master`; the local pre-push hook runs `npm run typecheck && npm test && npm run test:smoke` (`docs/ci.md`).
2. Watch CI: `gh run watch` on the `deploy.yml` run until it completes; confirm the deploy job (Pages) is green.
3. Confirm live: `curl -s https://kyoangel.github.io/game_kyo/dodge-drop/ | grep -o "3\.12\.0"` and `gh run list --workflow deploy.yml --limit 1` (memory rule: pre-push passing does not mean live; confirm the live version string before saying it is deployed).
4. Owner plays the live build (portrait and landscape, a run past 60 s and 120 s, the results hooks, the Play again button, each of the 8 skins, Chomp) and approves.
5. Only after approval: listening check and CrazyGames Preview per the checklist in `docs/specs/dodge-drop/v3-resubmit-notes.md`, then `/publish-crazygames dodge-drop`, which stops before Submit. The OWNER clicks Submit. After submit: `npm run mark-released -- dodge-drop crazygames submitted`.

**Confirm:**
- Live string shows 3.12.0; owner approval recorded in `docs/STATUS.md`.
- Claude never clicks Submit.

---

## Testing Strategy
- Unit tests (vitest, colocated): `planeDesigns.test.ts` (distinct, chubby, inside hit box, chomp mouth), `almostThere.test.ts` (ranking, caps, formatting, button size), `zones.test.ts` (boundaries, alignment with Gold and Overdrive, deterministic roll), `zoneCloud.test.ts` (convert-only, bounded shares, walls untouched, no mutation), `fairness.test.ts` (drift envelope), `schedule.test.ts` (300-seed property survivability for zone clouds at default and Gold start; determinism; density cap with pruning off), `musicTempo.test.ts`, `toastSlot.test.ts`, `strings.test.ts` (equal keys en/zh-TW plus new keys, unique skin names).
- Integration tests: `SpawnScheduler` end-to-end (planOne with zone transform, prune with drift envelope, planUntil/inject carrying fields); results pipeline `settleRun` to `almostThere` is covered by the pure inputs; the kit flag is exercised by the existing smoke suite on other games.
- E2E tests (Playwright, existing files): `e2e/dodge-drop.spec.ts` gains a `__dd.results.hooks` check and a zone check via `__dd.warp`; `e2e/results.spec.ts`, `e2e/crazygames-viewport.spec.ts`, `e2e/dodge-drop-mobile.spec.ts`, `e2e/rwd.spec.ts` cover layout in both orientations. Visual quality (cute, coherent) is by screenshot review with the owner, not by assertion.

## Recommended Delivery Path
**`Simplified TDD path`**, because: no database, API or auth is touched; the behaviour that can break gameplay (hit-box fit, fairness, hook ranking, zone timing) is pure logic that vitest covers fast with property tests; the remaining work is rendering that no unit test can judge, where a full new E2E suite would only duplicate the existing Playwright smoke and viewport specs. Use targeted extensions of the existing e2e files (Tasks 8 and 14) plus owner screenshot review instead of a new E2E layer. If the owner prefers the `E2E path`, add a dedicated Playwright spec that plays a seeded run to 125 s with the god-mode hook and asserts zone, banner text and results hooks in both viewports.

## Risks & Mitigations
- **Risk**: Chubby art looks cute in data but muddy at 64 px or at Shop card size. -> Mitigation: Task 4 screenshot review of all 8 planes at card, title and in-run sizes; geometry constants are easy to tune because the tests only enforce the box and ratios.
- **Risk**: The chubbier plane fills more of its 56 px box than the old thin plane, so it looks bigger than the hit box and near misses may feel like hits. -> Mitigation: hit box unchanged; the graze window is measured from the hit box; owner confirms feel in Task 19 and `PLANE_ART_SCALE` can drop to 1.1.
- **Risk**: Drifting clouds make a seeded field unsurvivable. -> Mitigation: validator envelope widens by the full amplitude (conservative), the transform runs before prune, 300-seed property tests at default and Gold start, shares are tunable constants.
- **Risk**: Zone-3 banner collides with the Overdrive countdown and banner at 117-123 s. -> Mitigation: `zoneBannerWindow` waits for the currently showing banner; verified by screenshot at 120 s.
- **Risk**: Kit change (`resultsOwnsRetryHint`) affects other games. -> Mitigation: opt-in flag, default off; smoke suite covers other games; commit touches only that branch of `GameOverScene`.
- **Risk**: Results screen too crowded in portrait (about 125 px free between the coin bar and the boost bar). -> Mitigation: line spacing budget and fallback layout in Task 8; Play again minimum size is a tested constant and never reduced.
- **Risk**: Renamed skins break old e2e or docs. -> Mitigation: Task 3 greps for old names first; ids and save data are untouched.
- **Risk**: Music "change" in zone 2 is subtle (tempo plus full layers, no new loop). -> Mitigation: it is a deliberate no-new-audio choice (open question 2); the banner and tint carry the zone change visually.
- **Risk**: Batch is large for one release. -> Mitigation: each task commits independently and each phase leaves the game playable; nothing is pushed until Task 19.

## Owner decisions (2026-11-29: all recommended defaults accepted; plane art keeps today's size)
The EXCEPTION tasks (4, 5, 8, 14 rendering; 15 configuration; 16, 17 generated) are approved by the owner to use the exception contract.

1. **Zone 3 and Overdrive both start at 120 s with the Neon medal.** Stack them (banner waits until OVERDRIVE ends) or move zone 3 to about 125 s? Recommended default: stack, banner queued after OVERDRIVE (current plan).
2. **Zone-2 music change without new audio.** Tempo +0.02 and full 4 layers (current plan), or switch to the rush/Overdrive loop for the whole zone? Recommended default: tempo +0.02 and full layers.
3. **Skin names.** Rename to Classic / Sprout / Bubble / Paper Dart / Gem / Honeycomb / Starwing / Prism (current plan) or keep the old shape names? Recommended default: rename.
4. **Play again button.** Replace the kit's "Tap anywhere to retry" text for dodge-drop only via the opt-in kit flag (current plan), or keep both? Recommended default: replace; tap-anywhere and Space / Enter still work.
5. **Do zone 2 drifting clouds continue in zone 3 alongside thunder columns?** Recommended default: yes, behaviours accumulate (shares 25% drift, 12% columns, converted not added, so density is unchanged).

## Success Criteria
- [ ] All 8 skins have distinct chubby planes; art including outline is inside today's 56 x 56 art box and at least 44.8 px wide; hit box and gameplay unchanged (planeDesigns tests green).
- [ ] Chomp is the skin's plane with a chewing mouth under the cockpit, flame hidden, clouds edible.
- [ ] Results show at most 3 closeness-ranked hook lines and a Play again button meeting the touch minimum in portrait and landscape; Space / Enter / tap-anywhere still retry; en and zh-TW strings complete.
- [ ] Zones switch at 60 s and 120 s with tint, banner (no overlap), music lift, drifting clouds (zone 2+) and thunder columns (zone 3); deterministic per seed.
- [ ] `PROPERTY_SEEDS=300 npm test` green: a way through always remains with zone clouds; spawn counts unchanged by zones (density cap).
- [ ] `npm run typecheck`, `npm run test:smoke`, `npm run test:rwd`, `npm run test:site`, `npm run test:portals` green, verified by an independent agent.
- [ ] `game.json` is 3.12.0; resubmit notes changelog, "What changed since v2.8.4" and checklist updated; covers and videos re-made and reviewed by the owner.
- [ ] Pushed, CI deploy green, live site confirmed at 3.12.0; owner has played it; Submit is clicked by the owner only.

## Progress log

### Batch 1 (Tasks 1-3) - done 2026-11-29
- Task 1 `a633b1a`: new `games/dodge-drop/src/planeDesigns.ts`, `planeDesigns.test.ts` (as planned, verbatim).
- Task 2 `4f83dc3`: `chompMouth` + `Mouth` appended to `planeDesigns.ts`; 3 tests; `MOUTH_OPEN_RY` / `MOUTH_SHUT_RY` constants.
- Task 3 `58afac9`: `src/strings.ts` skin names retitled en + zh-TW (Classic/Sprout/Bubble/Paper Dart/Gem/Honeycomb/Starwing/Prism; 經典/嫩芽/泡泡/紙飛機/寶石/蜂巢/星翼/稜鏡); `strings.test.ts` unique-names block. Old-name grep: only hit left is `docs/specs/dodge-drop/v3-resubmit-notes.md:104` (historical todo) - handle in Task 15. `medal.diamond` / 鑽石杯 are medal names, unrelated.
- Verification (commander re-run): `npm run typecheck` 0 errors; `npm test` 81 files / 681 tests passed (baseline 80 / 667). Inline review of diff: no issues.
- Deviations: none. Plan typo fixed: dispatch note now points at Task 18 for independent verification.

### Batch 2 (Tasks 4-5) - done 2026-11-30, awaiting owner visual review
- Task 4 `f00321b`: `src/skyArt.ts` `drawPlane(g, fill, skinId, lookUp=false)` draws from `planeDesign`; `src/skinArt.ts` passes skin id; `src/PlayScene.ts` flame start `PLAYER_Y + 20` (:453) and `updateFlame` offset `19 * scale` (:832, was 27).
- Task 5 `4d2b906`: `src/playArt.ts` `chompPlaneKey(scene, skin, open)` -> `dd-chomp-<id>-<open|shut>`; `PlayScene.ts` ~:800 uses it.
- Deviations: (1) `lookUp` param added to `drawPlane` (pupil looks up in Chomp). (2) Old cube `dd-chomp-open` texture kept because `boostIconKey('chomp')` (`playArt.ts:246`) uses it as the Shop/boost icon; `dd-chomp-closed` now unused. (3) Prism skin in Chomp applies the cycling tint instead of `clearTint()` (else white). (4) Body re-filled over wing/tail seams.
- Verification (commander re-run): typecheck 0 errors; `npm test` 81 files / 682 tests; agent ran `npm run test:smoke` 53 passed.
- Open for owner: Chomp mouth small at in-run size (open/shut hard to tell apart; geometry fixed by `chompMouth` tests); title idle plane overlapped by missions panel top edge (pre-existing?); landscape screenshots not taken yet. Screenshots: scratchpad `batch2/`.

### Owner feedback on Phase A - applied 2026-12-01
Owner asked for all three open items to be fixed. This changes the Task 1/2 acceptance criteria (owner decision 2026-12-01 overrides "wing <= 14 px" and "window r >= 7"):
- `f1a1b69`: planes read as planes. `planeDesigns.test.ts` now requires each wing >= 19 px, wingspan >= 1.4x fuselage width, a tail stabilizer >= 24 px wide on every skin, window radius 6-8 px on screen (5.5-6.5 design units); fuselage h/w <= 1.3, art box [4, 60] and >= 44.8 px width unchanged. Chomp mouth open rx 9 / ry 7 (was 6 / 4.5), shut is a flat smile arc (rx 6.5, ry 1.5, no teeth); test: open ry >= 6 and >= 3x shut. Files: `planeDesigns.ts`, `planeDesigns.test.ts`, `playArt.ts`.
- `2136a3d`: title idle plane overlap was pre-existing; portrait now plane scale 1.1, `baseY = height * 0.918`, bob 8 (`src/backdrop.ts` ~:50-62); landscape unchanged. Screenshot-verified only (no test hook).
- Verification (commander re-run): typecheck 0 errors; `npm test` 81 files / 683 tests; agent ran `test:smoke` 53 passed. Screenshots: scratchpad `batch3/` (portrait + landscape).
- Known leftover: the Chomp boost icon (title Boosts button, Shop) still uses the old cube `dd-chomp-open` texture.

### Owner feedback after playing 3.11.2 - 2026-12-02
- Chomp mouth on the plane dropped: Chomp is the original cube-face chomper again (`deb8f9a`; removed `chompPlaneKey`, `chompMouth`, `drawPlane` `lookUp`; 3 tests removed). Commander re-run: typecheck 0 errors, `npm test` 81 files / 680 tests. Not pushed yet.
- Owner: "by 5:03 everything has been seen; dying and restarting is not fun". Research `docs/specs/game-design/research-boss-stages.md`; decisions in its section 8. Phases B-D on hold pending a new spec + plan.
