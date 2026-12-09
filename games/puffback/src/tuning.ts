/** Tunable defaults (spec docs/specs/puffback/game-design.md, numbers marked (T)). Pure data, no imports. */

export const SIM_DT = 1 / 60;

// --- Field (spec §3) ---
export const SHORT_SIDE = 720;
export const LONG_SIDE = 1280;
/** The player band is the bottom 40 % of the field height. */
export const BAND_FRAC = 0.4;
export const LANES_PORTRAIT = 7;
export const LANES_LANDSCAPE = 11;
/** Junk spawns this far above the top edge. */
export const SPAWN_MARGIN = 70;

// --- Puffo (spec §3.2) ---
export const PUFFO_VISUAL = 96;
/** Hurtbox circle radius: 68 % of the 96 px visual diameter. */
export const HURT_R = 65 / 2;
export const HEARTS = 3;
export const IFRAMES = 1.0;
export const KEY_TOP_SPEED = 640;
export const KEY_ACCEL_TIME = 0.13;
export const KEY_STOP_TIME = 0.08;
export const MOUSE_MAX_SPEED = 1800;
export const DRAG_GAIN = 1.5;
export const LEAN_MAX_DEG = 14;

// --- Puff / bat (spec §3.2) ---
export const PUFF_WINDOW = 0.3;
export const PUFF_COOLDOWN = 1.2;
export const PUFF_RADIUS = 86;
export const PUFF_VISUAL_SCALE = 1.8;
export const BAT_SPEED = 950;
export const BAT_SPEED_PER_MASS = 30;
export const BAT_AIM_DEG_PER_VX = 0.02;
export const BAT_AIM_CLAMP_DEG = 25;
export const BAT_CONTACT_DEG = 10;
export const HITSTOP_BASE_MS = 50;
export const HITSTOP_PER_MASS_MS = 10;
export const HITSTOP_MAX_MS = 90;
export const SHAKE_BASE = 0.25;
export const SHAKE_PER_MASS = 0.03;

// --- Graze / combo / Bloom (spec §3.2, §3.6) ---
export const GRAZE_PX = 30;
export const COMBO_DECAY = 2.0;
export const BLOOM_THRESHOLDS = [0, 10, 20, 35, 50] as const;

// --- Wrecker (spec §3.4) ---
export const STICK_MASS_SLACK = 2;
export const BALL_R_PER_SQRT_MASS = 18;
export const STICK_SLOWDOWN = 0.92;
export const MASS_CAP = 12;
export const STUN_TIME = 0.5;
export const PROJECTILE_MIN_SPEED = 300;
export const WRECKER_MIN_MASS = 4;
export const ORBIT_R = 140;
export const ORBIT_RAD_S = 2.5;
export const ORBIT_BASE_S = 4;
export const ORBIT_PER_MASS_S = 0.5;
export const ORBIT_MAX_S = 10;
export const LAUNCH_SPEED = 1100;
export const WRECKER_RETURN_SPEED = 1500;
export const MAX_CHUNKS = 16;

// --- Junk kinds (spec §3.3) ---
export type JunkKind = 'pebble' | 'crate' | 'iron';
export interface JunkSpec {
  mass: number;
  /** Visual size (px); the hitbox is 90 % of it (R12). */
  size: number;
  speedMul: number;
  /** Lane shadow lead time before the band (s). */
  shadow: number;
  gems: number;
}
export const JUNK: Record<JunkKind, JunkSpec> = {
  pebble: { mass: 1, size: 34, speedMul: 1, shadow: 0.5, gems: 1 },
  crate: { mass: 3, size: 78, speedMul: 0.85, shadow: 0.6, gems: 3 },
  iron: { mass: 5, size: 70, speedMul: 1.25, shadow: 0.7, gems: 5 },
};
export const JUNK_HIT_SCALE = 0.9;
/** Pebble trio: three pebbles side by side, centred in the lane. */
export const TRIO_OFFSETS = [-34, 0, 34] as const;

// --- Gems (spec §3.2, §4) ---
export const GEM_SIZE = 26;
export const GEM_PICKUP_R = 58;
export const GEM_MAGNET_R = 130;
export const GEM_MAGNET_SPEED = 900;
export const GEM_GRAVITY = 900;
export const GEM_MAX_FALL = 420;
export const GEM_SPRINKLE = 3;

// --- Beat / tempo (spec §3.5) ---
/** [start second, bpm]; changes land on bar boundaries. */
export const TEMPO_MAP: ReadonlyArray<readonly [number, number]> = [
  [0, 120],
  [150, 128],
  [330, 136],
  [510, 144],
];
export const BEATS_PER_BAR = 4;

// --- Escalation (spec §3.8): [run second, arrivals/s, fall time s] ---
export const ESCALATION: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1.4, 1.9],
  [45, 1.8, 1.75],
  [120, 2.4, 1.55],
  [240, 3.0, 1.35],
  [360, 3.6, 1.2],
  [540, 4.5, 1.0],
];
/** First arrival after control (s). */
export const FIRST_ARRIVAL = 0.6;
export const CRATES_FROM = 4;
export const IRON_FROM = 18;
/** After 9:00 fall speed grows 5 % per minute (fall time floor 1.0 s already reached). */
export const LATE_SPEEDUP_PER_MIN = 0.05;
export const LATE_FROM = 540;

// --- Fairness (R09) ---
/** Conservative horizontal speed the validator assumes the player can sustain (keyboard top speed is 640). */
export const SAFE_PLAYER_SPEED = 520;

// --- Budgets (spec §6.1) ---
export const MAX_ENTITIES = 300;
export const MAX_PARTICLES = 250;

// --- Death / restart (spec §3.10) ---
export const DEATH_HITSTOP_MS = 80;
export const DEATH_SLOWMO_MS = 300;
export const RESULTS_AT = 0.6;
export const RETRY_ARMED_AT = 0.8;
