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
