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
