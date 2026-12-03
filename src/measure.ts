import { load, save } from './store';
import { isoToday } from './log';
import { inRange, saveProfile, WEIGHT_RANGE } from './data/profile';

export const FIELDS = [
  ['weight', 'Weight', 'kg'], ['chest', 'Chest', 'cm'], ['waist', 'Waist', 'cm'], ['hip', 'Hip', 'cm'],
  ['arm', 'Arm (flexed)', 'cm'], ['forearm', 'Forearm', 'cm'], ['shoulder', 'Shoulders', 'cm'],
  ['neck', 'Neck', 'cm'], ['thigh', 'Thigh', 'cm'],
] as const;
export type FieldKey = (typeof FIELDS)[number][0];
export type Measurement = { date: string } & Partial<Record<FieldKey, number>>;

export const measurements = () => load<Measurement[]>('measures', []);

/** Merges into today's entry if one exists, so several measurements can be added through the day. */
export function addMeasurement(values: Partial<Record<FieldKey, number>>): void {
  const list = measurements();
  const date = isoToday();
  const i = list.findIndex((m) => m.date === date);
  if (i >= 0) list[i] = { ...list[i], ...values };
  else list.push({ date, ...values });
  save('measures', list);
  // Your latest weight is what the calorie limit and calorie estimates use
  if (inRange(values.weight ?? null, WEIGHT_RANGE)) saveProfile({ weightKg: values.weight });
}

export const series = (key: FieldKey) =>
  measurements().filter((m) => m[key] !== undefined).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ date: m.date, value: m[key] as number }));

/** Only reports a change when there are two or more recorded entries. */
export function change(key: FieldKey): { first: number; last: number; delta: number; since: string } | null {
  const s = series(key);
  if (s.length < 2) return null;
  const first = s[0], last = s[s.length - 1];
  return { first: first.value, last: last.value, delta: Math.round((last.value - first.value) * 10) / 10, since: first.date };
}
