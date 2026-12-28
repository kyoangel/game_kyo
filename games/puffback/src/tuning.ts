/**
 * Tunable defaults (spec docs/specs/puffback/game-design.md, numbers marked (T); arena revision 2026-12-11).
 * Pure data, no imports. Section refs are spec sections.
 */

export const SIM_DT = 1 / 60;

// --- View + camera (spec §3 arena) ---
export const SHORT_SIDE = 720;
export const LONG_SIDE = 1280;
/** Spawns sit this far outside the view edge (§3.5). */
export const SPAWN_MARGIN = 60;
/** No spawn within this distance of Puffo (§3.11). */
export const SPAWN_MIN_DIST = 400;
export const CAM_LOOKAHEAD_S = 0.25;
export const CAM_LOOKAHEAD_MAX = 90;
/** Camera lerp per 1/60 s step. */
export const CAM_LERP = 0.2;
/** Enemies farther than this from Puffo are recycled to the spawn edge (§3.8). */
export const RECYCLE_DIST = 1400;
/** Share of recycled stragglers placed in the 120 deg arc ahead of a moving Puffo. */
export const RECYCLE_AHEAD = 0.7;

// --- Puffo + controls (§3.1, §3.2) ---
export const PUFFO_VISUAL = 96;
/** Hurtbox radius: 65 px diameter (68 % of the 96 px visual). */
export const HURT_R = 65 / 2;
export const HEARTS = 3;
export const IFRAMES = 1.0;
export const KEY_TOP_SPEED = 560;
export const KEY_ACCEL_TIME = 0.13;
export const KEY_STOP_TIME = 0.08;
export const POINTER_DEAD = 24;
export const POINTER_RANGE = 180;
export const POINTER_SPEED = 560;
export const DRAG_GAIN = 1.5;
export const DRAG_CAP = 900;
export const LEAN_MAX_DEG = 14;

// --- Puff / bat (§3.2) ---
export const PUFF_WINDOW = 0.3;
export const PUFF_COOLDOWN = 1.5;
export const PUFF_COOLDOWN_FLOOR = 0.8;
/** A puff that touches nothing: the next puff is possible this long after it (G0 concern 2). */
export const WHIFF_COOLDOWN = 1.8;
export const PUFF_RADIUS = 86;
export const PUFF_VISUAL_SCALE = 1.8;
/**
 * Auto-puff (G1.5, owner playtest 2026-12-12): Puffo puffs on its own; the player only moves.
 * Strike: a batable enters puff range inside the front arc of motion while Puffo moves >= AUTO_MOVE_MIN px/s.
 * Guard: any hostile that can be shoved would touch the hurtbox within AUTO_GUARD_T s (or is within AUTO_GUARD_GAP px).
 * Momentum rule: a puff while moving bats batables inside AUTO_BAT_ARC_DEG around the motion heading (the rest are
 * shoved); a puff while (nearly) still only shoves. Standing still therefore kills nothing (§3.0).
 */
export const AUTO_MOVE_MIN = 120;
export const AUTO_FRONT_DEG = 120;
export const AUTO_BAT_ARC_DEG = 240;
export const AUTO_GUARD_T = 0.12;
export const AUTO_GUARD_GAP = 10;
/** A shoved batable flies this far (px / sqrt(mass)) and is stunned STUN_TIME. */
export const SHOVE_PX = 120;
/** Guard puffs only while (nearly) still: with them while moving, the puff was a perfect shield (G1.5 bots). */
export const GUARD_WHILE_MOVING = false;
export const KNOCK_PX = 120;
export const STUN_TIME = 0.5;
export const BAT_SPEED = 950;
export const BAT_SPEED_PER_MASS = 30;
export const BAT_AIM_BEND_DEG = 20;
export const BAT_AIM_CONE_DEG = 60;
export const BAT_AIM_RANGE = 700;
export const BAT_INHERIT = 0.3;
export const HITSTOP_BASE_MS = 50;
export const HITSTOP_PER_MASS_MS = 10;
export const HITSTOP_MAX_MS = 90;
export const SHAKE_BASE = 0.25;
export const SHAKE_PER_MASS = 0.03;
/** Damage units a projectile deals per mass (§3.3), x1.5 for a launched Wrecker. */
export const DMG_PER_MASS = 3;
export const LAUNCH_DMG_MUL = 1.5;
/** A target hit by an orbiting/launched ball can take damage again after this (s). */
export const BALL_HIT_COOLDOWN = 0.25;
/** Ammo guarantee (§3.2): during the first AMMO_GUARANTEE_S, a batable within AMMO_RANGE on >= 1 of 2 beats. */
export const AMMO_GUARANTEE_S = 60;
export const AMMO_RANGE = 200;
export const AMMO_RUSH_SPEED = 300;
export const AMMO_RUSH_STOP = 150;

// --- Graze / combo / Bloom (§3.2, §3.6) ---
export const GRAZE_IN = 30;
export const GRAZE_OUT = 60;
export const GRAZE_REPEAT = 2.0;
export const COMBO_DECAY = 2.0;
/**
 * Combo leak (G1.5, Bloom rebalance): the combo also loses this fraction per second, so Bloom follows the recent kill
 * rate and B4 is a peak (good bot ~20-30 % of the time) instead of a state a good run never leaves (G1: 64 %).
 */
export const COMBO_LEAK = 0.08;
export const BLOOM_THRESHOLDS = [0, 15, 28, 56, 105] as const;
export const OVERPUFF_RADIUS = 1.25;
export const OVERPUFF_COOLDOWN = 0.85;
export const CONTACT_KNOCK = 160;
/** Kill ladder (§3.4.7). */
export const LADDER_GAP = 1.0;
export const SMASH_AT = 10;
export const SMASH_HITSTOP_MS = 60;
export const SMASH_SHAKE = 0.35;

// --- Wrecker (§3.4) ---
export const STICK_MASS_SLACK = 2;
export const BALL_R_PER_SQRT_MASS = 18;
export const STICK_SLOWDOWN = 0.92;
export const MASS_CAP = 12;
export const PROJ_RANGE = 700;
export const PROJECTILE_MIN_SPEED = 300;
export const NONBAT_BOUNCE_KEEP = 0.7;
export const WRECKER_MIN_MASS = 4;
/** First Wrecker assistance in the lesson opening; guard puffs use their normal reach. */
export const LESSON_WRECKER_MIN_MASS = 2;
export const LESSON_WRECKER_UNTIL = 30;
export const LESSON_STRIKE_RADIUS = 1.65;
export const LESSON_STRIKE_FRONT_DEG = 160;
export const ORBIT_R = 140;
export const ORBIT_RAD_S = 2.5;
export const ORBIT_BASE_S = 4;
export const ORBIT_PER_MASS_S = 0.5;
export const ORBIT_MAX_S = 10;
export const LAUNCH_SPEED = 1100;
/** Orbit end: the Wrecker is thrown automatically at the densest group (no boomerang), so nothing is wasted. */
export const AUTO_THROW = true;
export const LAUNCH_RANGE = 900;
export const LAUNCH_SEEK_RANGE = 600;
export const BOOMERANG_BONUS_S = 2;
/** A Wrecker lives at most this long in total (orbit + launches); without it chained launches keep one forever. */
export const WRECKER_LIFE_MAX = 14;
export const WRECKER_RETURN_SPEED = 1500;
export const MAX_CHUNKS = 16;
export const BOMB_RADIUS = 140;
export const BATTED_BOMB_RADIUS = 160;
export const BOMB_DMG = 6;
export const FRAGMENT_SPEED = 820;
export const FRAGMENT_RANGE = 320;

// --- Enemy roster (§3.3) ---
export type EnemyKind =
  | 'mite' | 'crab' | 'buzzer' | 'lobber' | 'beetle' | 'charger' | 'brute' | 'brick' | 'spiker' | 'splitter'
  | 'shell' | 'weight' | 'crate' | 'junk' | 'bulk';

export interface EnemySpec {
  mass: number;
  hp: number;
  /** Visual diameter (px); the hitbox is 90 % of it (R12). */
  size: number;
  speed: number;
  /** 'dizzy' = batable only while dizzy (Charger). */
  bat: 'yes' | 'no' | 'dizzy';
  /** Knocked back by a puff when not batable. */
  knock: boolean;
  /** Carcass/ammo lying around: never hurts Puffo. */
  harmless: boolean;
  /** Edge chevron while off-screen (§3.11 telegraphs). */
  tele: boolean;
}

export const ENEMY: Record<EnemyKind, EnemySpec> = {
  mite: { mass: 1, hp: 1, size: 44, speed: 95, bat: 'yes', knock: true, harmless: false, tele: false },
  crab: { mass: 3, hp: 3, size: 76, speed: 70, bat: 'yes', knock: true, harmless: false, tele: true },
  buzzer: { mass: 1, hp: 1, size: 44, speed: 150, bat: 'yes', knock: true, harmless: false, tele: false },
  lobber: { mass: 4, hp: 6, size: 86, speed: 80, bat: 'no', knock: true, harmless: false, tele: true },
  beetle: { mass: 2, hp: 2, size: 58, speed: 85, bat: 'yes', knock: true, harmless: false, tele: true },
  charger: { mass: 3, hp: 4, size: 72, speed: 100, bat: 'dizzy', knock: true, harmless: false, tele: true },
  brute: { mass: 6, hp: 18, size: 108, speed: 55, bat: 'no', knock: true, harmless: false, tele: true },
  brick: { mass: 3, hp: 3, size: 60, speed: 70, bat: 'no', knock: false, harmless: false, tele: true },
  spiker: { mass: 2, hp: 3, size: 64, speed: 120, bat: 'no', knock: false, harmless: false, tele: true },
  splitter: { mass: 2, hp: 2, size: 60, speed: 90, bat: 'yes', knock: true, harmless: false, tele: false },
  shell: { mass: 3, hp: 3, size: 56, speed: 180, bat: 'yes', knock: true, harmless: false, tele: true },
  weight: { mass: 5, hp: 5, size: 66, speed: 0, bat: 'yes', knock: true, harmless: true, tele: false },
  crate: { mass: 3, hp: 3, size: 62, speed: 0, bat: 'yes', knock: true, harmless: true, tele: false },
  /** G2: harmless drifting junk in the first minute: ammo that never hurts (a gently busy start). */
  junk: { mass: 1, hp: 1, size: 40, speed: 38, bat: 'yes', knock: true, harmless: true, tele: false },
  /** G2 boss 1, Bulk the Crate Crab (§3.9). HP and behaviour live in BOSS below. */
  bulk: { mass: 20, hp: 600, size: 200, speed: 0, bat: 'no', knock: false, harmless: false, tele: true },
};
export const ENEMY_HIT_SCALE = 0.9;
export const SEPARATION_PX = 4;
export const SEEK_TURN = 2;
/** Spatial hash cell (G1 row: 64 px). */
export const HASH_CELL = 64;
export const BUZZER_AMP = 60;
export const BUZZER_WAVE_HZ = 0.9;
export const CRAB_SIDESTEP = 40;
export const LOBBER_HOLD = 380;
export const LOB_FLIGHT = 0.8;
export const SHELL_SIT = 2.0;
export const BEETLE_FUSE_RANGE = 200;
export const BEETLE_FUSE = 2.0;
export const CHARGER_MIN = 300;
export const CHARGER_MAX = 420;
export const CHARGER_WIND = 0.9;
export const CHARGER_DASH_SPEED = 560;
export const CHARGER_DASH = 0.6;
export const CHARGER_DIZZY = 0.8;
export const CHARGER_MAX_WINDING = 2;
export const CHARGER_LINE_SEP_DEG = 30;
export const BRUTE_KNOCK = 50;
export const WALL_SPEED = 70;
export const WALL_GAP = 180;
export const SWARM_SPEED = 80;
export const SWARM_ARC_DEG = 240;
/** Seconds after a swarm arc during which no spawn enters its open side. */
export const SWARM_GAP_HOLD = 6;
/** Swarm Mites older than this stop seeking and flee (leftovers disperse after the swarm has passed; R09). */
export const SWARM_LIFE = 9;
export const FLEE_SPEED = 130;
/** A fleeing enemy this far from Puffo is removed (never recycled). */
export const FLEE_DESPAWN = 900;
/** Walker density cap around Puffo (R09): [run second, max hostile walkers within NEAR_R]; extras flee. */
export const NEAR_R = 600;
export const NEAR_CAP: ReadonlyArray<readonly [number, number]> = [
  [0, 6],
  [60, 12],
  [120, 18],
  [240, 16],
  [360, 18],
  [540, 20],
];
/** Gentler start: walkers move at EARLY_SPEED_MUL x speed at 0:00, ramping to 1.0 at EARLY_RAMP_S. */
export const EARLY_SPEED_MUL = 0.75;
export const EARLY_RAMP_S = 60;
export const SPIKER_TURN = 0.6;
/** Spikers are puff-proof: at most SPIKER_MAX[0] alive at their unlock, +1 per SPIKER_MAX[1] s; each drifts off after SPIKER_LIFE s. */
export const SPIKER_MAX: readonly [number, number] = [2, 90];
export const SPIKER_LIFE = 24;
/** Walkers hop on the beat: speed x (HOP_BASE + HOP_AMP x pulse), pulse 1 -> 0 over a beat (mean 1). */
export const HOP_BASE = 0.6;
export const HOP_AMP = 0.8;

// --- Director (§3.5, §3.8) ---
const BULK_ENTRY_S = 120;
/** [run second, alive target, spawns/s floor]. */
export const ESCALATION: ReadonlyArray<readonly [number, number, number]> = [
  [0, 3, 0.6],
  [12, 5, 0.9],
  [18, 6, 0.95],
  [36, 9, 1.2],
  [60, 13, 1.5],
  [90, 20, 2.0],
  [120, 34, 3.0],
  [240, 70, 4.5],
  [360, 96, 6.0],
  [540, 120, 8.0],
];
export const LATE_FROM = 540;
export const LATE_SPEEDUP_PER_MIN = 0.06;
export const LATE_SPEEDUP_CAP = 0.4;
export const UNLOCK: Readonly<Record<EnemyKind | 'swarm' | 'wall', number>> = {
  mite: 0, crab: 14, buzzer: 34, lobber: 80, swarm: 52, beetle: 60, charger: 70, brute: 90, wall: 120, brick: 120,
  spiker: 195, splitter: 270, shell: 0, weight: 0, crate: 0, junk: 0, bulk: BULK_ENTRY_S,
};
export const SWARM_EVERY: readonly [number, number] = [40, 60];
export const SWARM_MIN = 16;
export const SWARM_MAX = 40;
export const SWARM_MAX_AT = 270;
export const AHEAD_SHARE = 0.4;
export const AHEAD_ARC_DEG = 120;
/** Non-ahead spawns of a 2-bar phrase come from 1-2 sectors this wide. */
export const SECTOR_DEG = 120;
export const MAX_ENEMIES = 160;
export const MAX_ENTITIES = 300;
/** Max lobbers / walls alive at once. */
export const MAX_LOBBERS = 3;
export const MAX_WALLS = 1;
/** Spawn delayed this many 8th slots at most by the fairness validator, then dropped. */
export const MAX_DELAY_SLOTS = 4;
/** The director also judges a unit where walkers will be this many seconds later (not closer than FORECAST_MIN). */
export const FORECAST_S = 2.0;
export const FORECAST_MIN = 170;

// --- Fairness (§3.11) ---
export const ESCAPE_HEADINGS = 16;
export const ESCAPE_MIN_RUN = 3;
export const ESCAPE_SPEED = 520;
export const ESCAPE_HORIZON = 1.0;
export const ESCAPE_PAD = 8;
/** Walkers are projected at their mean speed (the beat hop averages 1.0x). */
export const ESCAPE_WALKER_MUL = 1.0;

// --- Gems, XP, pods (§3.7) ---
export const GEM_TIERS = [20, 5, 1] as const;
export const GEM_CAP = 40;
/** A new gem within this distance of a live gem merges into it (keeps the pickup count down). */
export const GEM_MERGE_R = 260;
/** New gems pop out and settle this long before the magnet takes them (later drops merge into them meanwhile). */
export const GEM_SETTLE = 1.2;
/** Gems flying to Puffo that touch merge (one pickup, same value). */
export const GEM_COALESCE_R = 90;
/** A pickup also absorbs gems already flying home within this distance (one chime, summed value). */
export const GEM_ABSORB_R = 340;
export const GEM_MAGNET_R = 130;
export const GEM_MAGNET_SPEED = 900;
export const GEM_PICKUP_R = 52;
export const GEM_HOMING_AGE = 6;
export const GEM_SPRINKLE = 3;
export const POD_FIRST_XP = 8;
export const POD_XP_GROWTH = 1.32;
/** After the first pod, the next threshold also needs at least this much XP (cadence 25-40 s, R27). */
export const POD_XP_MIN_STEP = 60;
export const POD_RING = 240;
export const POD_SHOCK_R = 200;
export const POD_SHOCK_PX = 150;
export const POD_LIFE = 4.0;
export const POD_BURST_AFTER = 1.0;
export const POD_R = 34;
export const POD_IDLE_COMBO = 5;
export const HEART_POD_CHANCE = 0.12;
/**
 * Gem regen (G1.5): while hurt, HEAL_XP of gem value picked up restores 1 heart (nothing is banked at full); each heal
 * makes the next one cost HEAL_XP_GROWTH x more, so it rescues a novice early but cannot make a strong run immortal.
 */
export const HEAL_XP = 120;
export const HEAL_XP_GROWTH = 3;
export const UPGRADE_MAX_LEVEL = 4;

// --- Upgrades (§3.7, 1-8 + Magnet Belly for the curated first offer) ---
export const PEA_RATE = [2, 3, 4, 5] as const;
export const PEA_STUN = 0.4;
export const PEA_SPEED = 900;
export const PEA_RANGE = 520;
export const BIG_PUFF_STEP = 0.15;
export const QUICK_PUFF_STEP = 0.12;
export const STICKY_CAP_STEP = 3;
export const STICKY_ORBIT_STEP = 1.5;
export const HEAVY_PIERCE = [1, 1, 2, 2] as const;
export const HEAVY_FRAGMENTS = [2, 2, 3, 3] as const;
export const SPIKES = [6, 8, 10, 12] as const;
export const SPIKE_SPEED = 720;
export const SPIKE_RANGE = 320;
export const THUNDER_TARGETS = [1, 2, 2, 3] as const;
export const THUNDER_RANGE = 240;
export const THUNDER_DMG = 2;
export const MINE_EVERY = [3, 3, 2, 2] as const;
export const MINE_RADIUS = [90, 103, 116, 130] as const;
export const MINE_FUSE = 1.0;
export const MINE_DMG = 4;
export const MAGNET_STEP = 0.3;

// --- Beat / tempo (§3.5) ---
/** [start second, bpm]; changes land on bar boundaries. */
export const TEMPO_MAP: ReadonlyArray<readonly [number, number]> = [
  [0, 120],
  [BULK_ENTRY_S, 128],
  [330, 136],
  [510, 144],
];
export const BEATS_PER_BAR = 4;

// --- Budgets (§6.1) ---
export const MAX_PARTICLES = 250;

// --- Death / restart (§3.10) ---
export const DEATH_HITSTOP_MS = 80;
export const DEATH_SLOWMO_MS = 300;
export const RESULTS_AT = 0.6;
export const RETRY_ARMED_AT = 0.8;

// --- G2 polish (G1.5 gate concerns, owner 2026-12-12 "keep optimizing") ---
/** A lobbed shell/crate this close to landing (s) inside puff range triggers the auto-puff: bat (moving) or deflect (still). */
export const LOB_CATCH_T = 0.24;
/** A deflected landing shell is shoved this far (px) from Puffo. */
export const LOB_DEFLECT_PX = 150;
/** Visual only: the spiky puffed pose shows this long (s), then the face eases back while the ring still flashes. */
export const PUFF_POSE_S = 0.12;
/** Harmless drifting junk (first minute): max alive, until when, spawn chance per hat slot. */
export const JUNK_UNTIL = 60;
export const JUNK_MAX = 4;
export const JUNK_CHANCE = 0.3;
/** Gem trails ahead of Puffo early on: every N s from GEM_TRAIL_FROM until GEM_TRAIL_UNTIL, GEM_TRAIL_N gems apart by GEM_TRAIL_GAP. */
export const GEM_TRAIL_FROM = 5;
export const GEM_TRAIL_EVERY = 8;
export const GEM_TRAIL_UNTIL = 45;
export const GEM_TRAIL_N = 5;
export const GEM_TRAIL_GAP = 72;
/** A small arc of Mites on the crash at 0:28, before the full swarm at 0:52. */
export const MINI_SWARM_AT = 28;
export const MINI_SWARM_N = 8;
/** The mini-swarm closes from a narrower arc (a wide open side: it adds bustle, not a trap; R09). */
export const MINI_SWARM_ARC_DEG = 150;

// --- G2 boss framework (§3.9) ---
export interface BossSpec {
  /** Run second it enters (a bar boundary: the tempo changes here). */
  at: number;
  hp: number;
  /** Circles Puffo at this distance (px) at this speed (px/s). */
  orbit: number;
  speed: number;
  /** HP fractions where phases 2 and 3 start. */
  phases: readonly [number, number];
  /** Seconds between throws per phase. */
  throwEvery: readonly [number, number, number];
  /** Throws per volley per phase. */
  volley: readonly [number, number, number];
  /** Seconds between claw slams per phase (the first slam after `slamFirst`). */
  slamEvery: readonly [number, number, number];
  slamFirst: number;
  /** Slam: telegraph circle radius (px), wind-up (s), belly-open window (s), damage multiplier while open. */
  slamR: number;
  slamWind: number;
  lidOpen: number;
  lidMul: number;
  /** Flies off if not beaten after this long (s). */
  flee: number;
}
export const BOSS_BULK: BossSpec = {
  at: BULK_ENTRY_S,
  hp: 850,
  orbit: 420,
  speed: 150,
  phases: [0.66, 0.33],
  throwEvery: [2.0, 1.6, 1.6],
  volley: [1, 2, 2],
  slamEvery: [9, 7.5, 6],
  slamFirst: 6,
  slamR: 120,
  slamWind: 1.0,
  lidOpen: 1.5,
  lidMul: 2,
  flee: 90,
};
/** Boss intro (R07 <= 1.5 s): it walks in from off-screen and does not attack yet; the edge chevron shows 1.0 s ahead. */
export const BOSS_INTRO = 1.4;
export const BOSS_CHEVRON = 1.0;
/** A boss can be hit again by the same ball only after this long (s): an orbiting Wrecker cannot grind it. */
export const BOSS_HIT_COOLDOWN = 0.5;
/** Aim assist toward the boss: a bat bends up to this many deg toward it if it lies within the cone. */
export const BOSS_AIM_BEND_DEG = 35;
export const BOSS_AIM_CONE_DEG = 110;
export const BOSS_AIM_RANGE = 1100;
/** During a boss the director's alive target falls to this share (§3.8). */
export const BOSS_TARGET_SHARE = 0.6;
/** Kill: slow-mo (ms, scene), chest gem value, and the chest drops a pod set at once. */
export const BOSS_KILL_SLOWMO_MS = 600;
export const BOSS_CHEST_VALUE = 60;
/** Peas only chip a boss (§3.7). */
export const BOSS_PEA_CHIP = 0.25;
