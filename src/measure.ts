import { load, save } from './store';
import { isoToday } from './log';
import { inRange, parseNum, saveProfile, WEIGHT_RANGE } from './data/profile';

export const FIELDS = [
  ['weight', 'Weight', 'kg'], ['chest', 'Chest', 'cm'], ['waist', 'Waist', 'cm'], ['hip', 'Hip', 'cm'],
  ['arm', 'Arm (flexed)', 'cm'], ['forearm', 'Forearm', 'cm'], ['shoulder', 'Shoulders', 'cm'],
  ['neck', 'Neck', 'cm'], ['thigh', 'Thigh', 'cm'],
] as const;
export type FieldKey = (typeof FIELDS)[number][0];
export type Measurement = { date: string } & Partial<Record<FieldKey, number>>;

export const measurements = () => load<Measurement[]>('measures', []);

/** The column each measurement uses in the Supabase `body_measurements` table. */
export const CLOUD_COLUMN: Record<FieldKey, string> = {
  weight: 'weight_kg', chest: 'chest_cm', waist: 'waist_cm', hip: 'hip_cm', arm: 'arm_cm',
  forearm: 'forearm_cm', shoulder: 'shoulder_cm', neck: 'neck_cm', thigh: 'thigh_cm',
};

/**
 * Brings rows saved in Supabase onto the phone. A value already on the phone is kept (it may not be uploaded yet);
 * the cloud only fills what the phone is missing. Nothing is ever removed. Returns true when something was added.
 */
export function mergeCloudMeasurements(rows: Record<string, unknown>[]): boolean {
  const list = measurements();
  let added = false;
  for (const row of rows) {
    const date = typeof row.measured_on === 'string' ? row.measured_on.slice(0, 10) : '';
    if (!date) continue;
    let entry = list.find((m) => m.date === date);
    for (const [key] of FIELDS) {
      const raw = row[CLOUD_COLUMN[key]];
      if (raw === null || raw === undefined || raw === '') continue;
      const n = Number(raw);
      if (!Number.isFinite(n)) continue;
      if (!entry) { entry = { date }; list.push(entry); }
      if (entry[key] === undefined) { entry[key] = n; added = true; }
    }
  }
  if (added) save('measures', list);
  return added;
}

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

/** The most recent value recorded for each measurement, whichever day it was entered. */
export function latestValues(): Partial<Record<FieldKey, number>> {
  const out: Partial<Record<FieldKey, number>> = {};
  for (const [key] of FIELDS) {
    const s = series(key);
    if (s.length) out[key] = s[s.length - 1].value;
  }
  return out;
}

export const BODY_CM_RANGE = [5, 300] as const;

/** Checks what was typed. Blank boxes are skipped; anything filled in must be a sensible number. */
export function parseMeasurements(form: Partial<Record<FieldKey, string>>): { values: Partial<Record<FieldKey, number>>; error: string | null } {
  const values: Partial<Record<FieldKey, number>> = {};
  for (const [key, label, unit] of FIELDS) {
    const text = (form[key] ?? '').trim();
    if (text === '') continue;
    const n = parseNum(text);
    const range = key === 'weight' ? WEIGHT_RANGE : BODY_CM_RANGE;
    if (!inRange(n, range)) return { values: {}, error: `${label} must be a number between ${range[0]} and ${range[1]} ${unit}.` };
    values[key] = Math.round(n * 10) / 10;
  }
  if (Object.keys(values).length === 0) return { values, error: 'Enter at least one measurement.' };
  return { values, error: null };
}
