import type { SupabaseClient, User } from '@supabase/supabase-js';
import { addMeasurement, measurements, mergeCloudMeasurements } from '../measure';
import { liveSession } from '../lib/network';
import { load, save } from '../store';
import { getProfile, saveProfile, type Experience, type Profile, type Sex } from './profile';

// Supabase is where a person's details live. The phone keeps a copy so the app opens instantly and works offline.
// The `profiles` table holds the basic details; the sign-in account's own record holds the complete copy,
// including the details the table has no column for (activity level, goal, health notes).

const COLUMNS = 'full_name,date_of_birth,gender,height_cm,weight_kg,experience,running_ability,units';
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined => (allowed.includes(v as T) ? (v as T) : undefined);
const num = (v: unknown): number | null | undefined => (v === null || v === undefined || v === '' ? undefined : Number.isFinite(Number(v)) ? Number(v) : undefined);

type Row = Record<string, unknown>;

/** The full copy kept on the account. Stored as one object so it can be replaced in one go. */
export const metaOf = (p: Profile) => ({
  full_name: p.name.trim(),
  fp_profile: {
    dob: p.dob, sex: p.sex, heightCm: p.heightCm, weightKg: p.weightKg, activity: p.activity, goal: p.goal,
    conditions: p.conditions, experience: p.experience, runningAbility: p.runningAbility, units: p.units,
  },
});

function clean(o: Partial<Profile>): Partial<Profile> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<Profile>;
}

/** Reads what the account record holds. Anything missing or not understood is left out. */
export function fromMeta(meta: Row | undefined): Partial<Profile> {
  const m = (meta ?? {}) as Row;
  const f = (m.fp_profile ?? {}) as Row;
  return clean({
    name: typeof m.full_name === 'string' ? m.full_name : undefined,
    dob: typeof f.dob === 'string' && f.dob ? f.dob : undefined,
    sex: oneOf<Sex>(f.sex, ['male', 'female', 'other']),
    heightCm: num(f.heightCm),
    weightKg: num(f.weightKg),
    activity: oneOf(f.activity, ['sedentary', 'light', 'moderate', 'active'] as const),
    goal: oneOf(f.goal, ['lose', 'maintain', 'gain'] as const),
    conditions: typeof f.conditions === 'string' ? f.conditions : undefined,
    experience: oneOf<Experience>(f.experience, ['beginner', 'intermediate', 'advanced']),
    runningAbility: typeof f.runningAbility === 'string' ? f.runningAbility : undefined,
    units: oneOf(f.units, ['metric', 'imperial'] as const),
  });
}

/** Reads a row of the `profiles` table. Empty columns are left out so they never wipe a value. */
export function fromRow(row: Row | null | undefined): Partial<Profile> {
  if (!row) return {};
  return clean({
    name: typeof row.full_name === 'string' && row.full_name.trim() ? row.full_name : undefined,
    dob: typeof row.date_of_birth === 'string' && row.date_of_birth ? row.date_of_birth : undefined,
    sex: oneOf<Sex>(row.gender, ['male', 'female', 'other']),
    heightCm: num(row.height_cm),
    weightKg: num(row.weight_kg),
    experience: oneOf<Experience>(row.experience, ['beginner', 'intermediate', 'advanced']),
    runningAbility: typeof row.running_ability === 'string' && row.running_ability ? row.running_ability : undefined,
    units: oneOf(row.units, ['metric', 'imperial'] as const),
  });
}

/** The table row wins where it has a value; the account record fills the rest. */
export const mergeCloud = (row: Row | null | undefined, meta: Row | undefined): Partial<Profile> => ({ ...fromMeta(meta), ...fromRow(row) });

/** Saves the details to Supabase. Returns an error message, or null when everything was saved. */
export async function pushProfile(sb: SupabaseClient, userId: string, p: Profile): Promise<string | null> {
  const row = {
    full_name: p.name.trim(), date_of_birth: p.dob || null, gender: p.sex || null, height_cm: p.heightCm, weight_kg: p.weightKg,
    experience: p.experience || null, running_ability: p.runningAbility.trim() || null, units: p.units,
  };
  const upd = await sb.from('profiles').update(row).eq('id', userId).select('id');
  if (upd.error) return upd.error.message;
  if (!upd.data || upd.data.length === 0) {
    const ins = await sb.from('profiles').insert({ id: userId, ...row });
    if (ins.error) return ins.error.message;
  }
  const meta = await sb.auth.updateUser({ data: metaOf(p) });
  return meta.error ? meta.error.message : null;
}

/** Copies the person's saved measurements from Supabase onto the phone. Returns false when they could not be read. */
export async function pullMeasurements(sb: SupabaseClient, userId: string): Promise<boolean> {
  try {
    const { data, error } = await sb.from('body_measurements').select('*').eq('user_id', userId).order('measured_on');
    if (error) return false;
    mergeCloudMeasurements((data ?? []) as Row[]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Brings the phone's copy up to date with Supabase. Run when someone signs in or the app opens.
 * Details changed offline and not yet uploaded are uploaded instead of being overwritten.
 */
export async function pullProfile(sb: SupabaseClient, user: User): Promise<void> {
  // Without a live sign-in Supabase would answer as an anonymous visitor, with empty results instead of errors. Do nothing then.
  if (!(await liveSession(sb))) return;
  // Saved measurements come back first, so the sign-up weight below is never added on top of real history
  const measuresRead = await pullMeasurements(sb, user.id);
  if (load<boolean>('profileDirty', false)) {
    const err = await pushProfile(sb, user.id, getProfile());
    if (!err) save('profileDirty', false);
    return;
  }
  const { data: row } = await sb.from('profiles').select(COLUMNS).eq('id', user.id).maybeSingle();
  const cloud = mergeCloud(row as Row | null, user.user_metadata as Row | undefined);
  if (Object.keys(cloud).length === 0) return;
  const p = saveProfile(cloud);
  // The weight trend on Progress starts from the weight given at sign-up. Only for an account with no saved measurements
  // anywhere: if Supabase could not be read, nothing is added, because it may already hold real ones.
  if (p.weightKg && measuresRead && measurements().length === 0) addMeasurement({ weight: p.weightKg });
  // An account created before it could be confirmed has its details only on the account record: copy them to the table
  if (!row || !(row as Row).date_of_birth) await pushProfile(sb, user.id, p);
}
