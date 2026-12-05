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

export type Latest = Partial<Record<FieldKey, { value: number; date: string }>>;

/** The newest value recorded for each measurement, and the day it was recorded. */
export function latestValues(list: Measurement[] = measurements()): Latest {
  const out: Latest = {};
  for (const m of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const [key] of FIELDS) {
      const v = m[key];
      if (v !== undefined) out[key] = { value: v, date: m.date };
    }
  }
  return out;
}

/** True once any body measurement (not just weight) has been entered. */
export const hasBodyMeasurements = (l: Latest = latestValues()): boolean => FIELDS.some(([k]) => k !== 'weight' && l[k] !== undefined);

export interface FormResult { values: Partial<Record<FieldKey, number>>; error: string | null; unchanged: boolean }

/** Checks what was typed. Only values that differ from the latest saved ones are returned, so an unchanged field does not add a new point to its chart. */
export function readMeasureForm(form: Partial<Record<FieldKey, string>>, latest: Latest): FormResult {
  const values: Partial<Record<FieldKey, number>> = {};
  let filled = 0;
  for (const [key, label, unit] of FIELDS) {
    const text = form[key] ?? '';
    if (text.trim() === '') continue;
    const n = parseNum(text);
    if (n === null || n <= 0) return { values: {}, error: `${label} must be a number above 0.`, unchanged: false };
    if (key === 'weight' ? !inRange(n, WEIGHT_RANGE) : n > 300) {
      return { values: {}, error: key === 'weight' ? `Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.` : `${label} looks too large. Enter it in ${unit}.`, unchanged: false };
    }
    filled += 1;
    if (latest[key]?.value !== n) values[key] = n;
  }
  if (filled === 0) return { values: {}, error: 'Enter at least one measurement.', unchanged: false };
  if (Object.keys(values).length === 0) {
    // Only the weight already in your profile was there, so nothing new has been entered yet
    return hasBodyMeasurements(latest) ? { values, error: null, unchanged: true } : { values, error: 'Enter at least one measurement.', unchanged: false };
  }
  return { values, error: null, unchanged: false };
}

/** The text to put in the form boxes: the latest saved value of each measurement, or the profile weight. */
export function formFrom(latest: Latest, profileWeight: number | null): Partial<Record<FieldKey, string>> {
  const out: Partial<Record<FieldKey, string>> = {};
  for (const [key] of FIELDS) {
    const v = latest[key]?.value ?? (key === 'weight' ? profileWeight ?? undefined : undefined);
    if (v !== undefined) out[key] = String(v);
  }
  return out;
}

/** Adds measurements saved to the account that this phone does not have, such as after signing in on a new phone. Values on this phone win. */
export function mergeRemote(local: Measurement[], rows: Record<string, unknown>[]): Measurement[] {
  const columns: Record<FieldKey, string> = {
    weight: 'weight_kg', chest: 'chest_cm', waist: 'waist_cm', hip: 'hip_cm', arm: 'arm_cm',
    forearm: 'forearm_cm', shoulder: 'shoulder_cm', neck: 'neck_cm', thigh: 'thigh_cm',
  };
  const out = local.map((m) => ({ ...m }));
  for (const r of rows) {
    const date = typeof r.measured_on === 'string' ? r.measured_on.slice(0, 10) : '';
    if (!date) continue;
    let entry = out.find((m) => m.date === date);
    for (const [key] of FIELDS) {
      const raw = r[columns[key]];
      const n = raw === null || raw === undefined ? NaN : Number(raw);
      if (!Number.isFinite(n) || n <= 0) continue;
      if (!entry) { entry = { date }; out.push(entry); }
      if (entry[key] === undefined) entry[key] = n;
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
