export type BoostId = 'speedPact' | 'chronoDust' | 'slayerOil' | 'goldPouch';

export interface BoostSpec {
  id: BoostId;
  cost: number; // Crystals per run
  color: number;
}

export const BOOST_CATALOG: readonly BoostSpec[] = [
  { id: 'speedPact', cost: 34, color: 0x34d399 },
  { id: 'chronoDust', cost: 34, color: 0x38bdf8 },
  { id: 'slayerOil', cost: 34, color: 0xf43f5e },
  { id: 'goldPouch', cost: 34, color: 0xd97706 },
];

export function isBoostId(v: unknown): v is BoostId {
  return typeof v === 'string' && BOOST_CATALOG.some((b) => b.id === v);
}

export function getBoostSpec(id: BoostId): BoostSpec {
  return BOOST_CATALOG.find((b) => b.id === id) ?? BOOST_CATALOG[0];
}
