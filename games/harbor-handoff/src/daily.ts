import { generateTimetable } from './timetable.ts';
import type { Wharf } from './shift.ts';
import type { Loadout } from './tuning.ts';

export const STANDARD_CREW: Loadout = Object.freeze({ gangway: 1, boarding: 1, shelter: 1 });
const DAY_MS = 86_400_000;
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function utcDate(clock: () => number = Date.now): string {
  return new Date(clock()).toISOString().slice(0, 10);
}

export function isDate(value: string): boolean {
  const timestamp = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(timestamp) && utcDate(() => timestamp) === value;
}

export function shortDate(date: string): string {
  return dateLabel.format(Date.parse(date));
}

export function recentDates(date: string): string[] {
  return Array.from({ length: 7 }, (_, offset) => utcDate(() => Date.parse(date) - offset * DAY_MS));
}

function hash(value: string): number {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
}

export function dailyWharf(date: string): Wharf {
  return (Date.parse(date) / DAY_MS) % 2 === 0 ? 'market' : 'express';
}

export function dailyShift(date: string) {
  const wharf = dailyWharf(date);
  return { date, wharf, timetable: generateTimetable(wharf, hash(`harbor-daily-v1:${date}`), STANDARD_CREW) };
}

const POOLS = [
  [
    { kind: 'deliver', target: 120, label: 'Deliver 120 passengers' },
    { kind: 'fill', target: 10, label: 'Fill 10 ferries' },
    { kind: 'daily', target: 1, label: 'Complete the Daily Shift' },
  ],
  [
    { kind: 'deliver', target: 180, label: 'Deliver 180 passengers' },
    { kind: 'fill', target: 16, label: 'Fill 16 ferries' },
    { kind: 'silver', target: 1, label: 'Earn Silver or better' },
  ],
  [
    { kind: 'score', target: 115, label: 'Score 115 in one shift' },
    { kind: 'streak', target: 3, label: 'Fill 3 ferries in a row' },
    { kind: 'fill', target: 18, label: 'Fill 18 ferries' },
  ],
] as const;
export type MissionKind = typeof POOLS[number][number]['kind'];
export type MissionProgress = Record<MissionKind, number>;
export const EMPTY_MISSIONS: Readonly<MissionProgress> = { deliver: 0, fill: 0, daily: 0, silver: 0, score: 0, streak: 0 };

export function missionsFor(date: string) {
  const used = new Set<MissionKind>();
  return POOLS.map((pool, tier) => {
    const options = pool.filter(({ kind }) => !used.has(kind));
    const index = hash(`harbor-missions-v1:${tier}:${date}`) % options.length;
    const mission = options[index]!;
    used.add(mission.kind);
    return { ...mission, id: `${tier}:${mission.kind}`, reward: [30, 50, 80][tier]! };
  });
}
