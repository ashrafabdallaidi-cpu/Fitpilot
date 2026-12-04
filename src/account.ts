import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getProfile, hasProfileData, saveProfile, type Activity, type Experience, type Goal, type Profile, type Sex } from './data/profile';
import { load, save } from './store';

// People sign in with a username and a password. Supabase Auth wants an email address, so the username is turned
// into an address that is never emailed (turn off "Confirm email" in Supabase). Typing a real email also works.

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,19}$/;
export const cleanUsername = (s: string): string => s.trim().toLowerCase();
export const validUsername = (s: string): boolean => USERNAME_RE.test(cleanUsername(s));

export function loginEmail(input: string, domain: string): string {
  const t = input.trim().toLowerCase();
  return t.includes('@') ? t : `${t}@${domain}`;
}

export function displayUsername(email: string | undefined, domain: string): string {
  if (!email) return '';
  const tail = `@${domain}`;
  return email.endsWith(tail) ? email.slice(0, -tail.length) : email;
}

type Stored = Partial<Profile> & { programStart?: string };

const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The profile as the account stores it. Anything that is not the expected type is dropped. */
export function cleanStored(raw: unknown): Stored {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    name: str(r.name), dob: /^\d{4}-\d{2}-\d{2}$/.test(str(r.dob)) ? str(r.dob) : '',
    sex: oneOf<Sex | ''>(r.sex, ['male', 'female', 'other'], ''), heightCm: numOrNull(r.heightCm), weightKg: numOrNull(r.weightKg),
    activity: oneOf<Activity>(r.activity, ['sedentary', 'light', 'moderate', 'active'], 'light'),
    goal: oneOf<Goal>(r.goal, ['lose', 'maintain', 'gain'], 'maintain'),
    conditions: str(r.conditions), experience: oneOf<Experience>(r.experience, ['', 'beginner', 'intermediate', 'advanced'], ''),
    runningAbility: str(r.runningAbility), units: r.units === 'imperial' ? 'imperial' : 'metric',
    programStart: /^\d{4}-\d{2}-\d{2}$/.test(str(r.programStart)) ? str(r.programStart) : undefined,
  };
}

/** Puts the details stored on the account into this phone's cache, when the cache has none yet. */
export function hydrateFromUser(user: User): void {
  const stored = cleanStored(user.user_metadata?.fp_profile);
  const { programStart, ...profile } = stored;
  if (!hasProfileData(getProfile()) && hasProfileData({ ...getProfile(), ...profile })) saveProfile(profile);
  if (programStart && !load<string | null>('start', null)) save('start', programStart);
}

/**
 * Saves the cached profile to the account (user metadata holds every field) and copies the basic columns into the
 * `profiles` table for the web dashboard. Returns an error message, or '' when it worked. A failed save is retried.
 */
export async function pushProfile(sb: SupabaseClient, uid: string, opts: { account?: boolean } = {}): Promise<string> {
  const p = getProfile();
  let message = '';
  if (opts.account !== false) {
    const { error } = await sb.auth.updateUser({ data: { full_name: p.name, fp_profile: { ...p, programStart: load<string | null>('start', null) ?? undefined } } });
    if (error) message = error.message;
  }
  const row = {
    full_name: p.name, date_of_birth: p.dob || null, gender: p.sex || null, height_cm: p.heightCm, weight_kg: p.weightKg,
    experience: p.experience || null, running_ability: p.runningAbility || null, units: p.units,
  };
  try {
    const up = await sb.from('profiles').update(row).eq('id', uid).select('id');
    if (!up.error && (up.data?.length ?? 0) === 0) await sb.from('profiles').insert({ id: uid, ...row });
  } catch {
    /* the account copy above is the one the app reads */
  }
  save('profileDirty', message !== '');
  return message;
}
