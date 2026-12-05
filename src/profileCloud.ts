import type { SupabaseClient } from '@supabase/supabase-js';
import { ACTIVITY, GOALS } from './calories';
import { getProfile, inRange, WEIGHT_RANGE, type Activity, type Experience, type Goal, type Profile, type Sex } from './data/profile';
import { measurements, mergeRemote } from './measure';
import { load, save } from './store';

// The user's profile lives on Supabase. The columns below already exist on `profiles`. Goal, activity level and
// health notes have no column, so they are kept in the account's own metadata (nothing extra to set up).
const COLUMNS = 'full_name,date_of_birth,gender,height_cm,weight_kg,experience,running_ability,units';

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const text = (v: unknown, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');

type Meta = Record<string, unknown>;
type Row = Record<string, unknown> | null;

/** Turns what Supabase holds into a profile. Pure, so it can be tested. */
export function profileFrom(row: Row, meta: Meta, current: Profile): Profile {
  return {
    ...current,
    name: text(row?.full_name) || text(meta.full_name, 120),
    dob: text(row?.date_of_birth, 10),
    sex: oneOf<Sex | ''>(row?.gender, ['male', 'female', 'other'], ''),
    heightCm: numOrNull(row?.height_cm),
    weightKg: numOrNull(row?.weight_kg),
    experience: oneOf<Experience>(row?.experience, ['beginner', 'intermediate', 'advanced'], ''),
    runningAbility: text(row?.running_ability, 200),
    units: row?.units === 'imperial' ? 'imperial' : 'metric',
    goal: oneOf<Goal>(meta.fp_goal, Object.keys(GOALS) as Goal[], 'maintain'),
    activity: oneOf<Activity>(meta.fp_activity, Object.keys(ACTIVITY) as Activity[], 'light'),
    conditions: text(meta.fp_conditions, 300),
    onboarded: meta.fp_onboarded === true,
  };
}

/** The newest weight entered under Progress that has not been copied to the account yet, if any. */
function unsyncedWeight(): number | null {
  const w = measurements().filter((m) => m.weight !== undefined).sort((a, b) => a.date.localeCompare(b.date)).pop()?.weight;
  return w !== undefined && w !== load<number | null>('pushedWeight', null) ? w : null;
}

/** Reads the signed-in user's profile from Supabase into this account's working copy. Returns an error message, or null. */
export async function pullProfile(sb: SupabaseClient, userId: string): Promise<string | null> {
  const [rowRes, userRes] = await Promise.all([
    sb.from('profiles').select(COLUMNS).eq('id', userId).maybeSingle(),
    sb.auth.getUser(),
  ]);
  if (rowRes.error) return rowRes.error.message;
  if (userRes.error || !userRes.data.user) return userRes.error?.message ?? 'Could not read your account.';
  const next = profileFrom(rowRes.data as Row, userRes.data.user.user_metadata ?? {}, getProfile());
  const local = unsyncedWeight();
  if (local !== null && inRange(local, WEIGHT_RANGE)) next.weightKg = local; // a weight you entered offline wins until it uploads
  save('profile', next);
  return null;
}

/** Writes the profile to Supabase. Returns an error message, or null when it is saved. */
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
  const meta = await sb.auth.updateUser({
    data: { full_name: p.name.trim(), fp_goal: p.goal, fp_activity: p.activity, fp_conditions: p.conditions.trim(), fp_onboarded: p.onboarded },
  });
  if (meta.error) return meta.error.message;
  if (p.weightKg !== null) save('pushedWeight', p.weightKg, true);
  return null;
}

/** Adds the measurements saved on the account that this phone does not have yet (a new phone, say). Returns an error message, or null. */
export async function pullMeasurements(sb: SupabaseClient, userId: string): Promise<string | null> {
  const res = await sb.from('body_measurements').select('*').eq('user_id', userId).order('measured_on');
  if (res.error) return res.error.message;
  save('measures', mergeRemote(measurements(), (res.data ?? []) as Record<string, unknown>[]), true); // quiet: it is already on the account
  return null;
}
