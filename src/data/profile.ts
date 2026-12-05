import { load, save } from '../store';

// Nothing in this file belongs to a particular person. Every value is typed in by the signed-in user, kept in
// their Supabase account, and mirrored here (per account) so the app can read it without waiting for the network.

export type Sex = 'male' | 'female' | 'other';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
export type Goal = 'lose' | 'maintain' | 'gain';
export type Experience = '' | 'beginner' | 'intermediate' | 'advanced';

export interface Profile {
  name: string;
  dob: string; // YYYY-MM-DD, empty until filled in
  sex: Sex | '';
  heightCm: number | null;
  weightKg: number | null;
  activity: Activity;
  goal: Goal;
  conditions: string; // health conditions, injuries, allergies
  experience: Experience;
  runningAbility: string;
  units: 'metric' | 'imperial';
  onboarded: boolean; // true once the user has finished first-time set-up
}

export const emptyProfile: Profile = {
  name: '', dob: '', sex: '', heightCm: null, weightKg: null, activity: 'light', goal: 'maintain',
  conditions: '', experience: '', runningAbility: '', units: 'metric', onboarded: false,
};

export const WEIGHT_RANGE = [30, 200] as const;
export const HEIGHT_RANGE = [100, 250] as const;
export const inRange = (v: number | null, [lo, hi]: readonly [number, number]): v is number => v !== null && Number.isFinite(v) && v >= lo && v <= hi;

/** "58", "58.5" and "58,5" all work. Returns null for blank or invalid text. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function getProfile(): Profile {
  const p: Profile = { ...emptyProfile, ...load<Partial<Profile>>('profile', {}) };
  // Earlier versions kept weight under its own key
  if (p.weightKg === null) {
    const old = load<number | null>('weightKg', null);
    if (old) p.weightKg = old;
  }
  return p;
}

export function saveProfile(patch: Partial<Profile>): Profile {
  const next = { ...getProfile(), ...patch };
  save('profile', next);
  return next;
}

export const hasProfileData = (p: Profile): boolean => !!(p.name.trim() || p.dob || p.sex || p.heightCm || p.weightKg);

export const firstName = (p: Profile): string => p.name.trim().split(/\s+/)[0] ?? '';

/** Whole years on a date. Returns NaN for text that is not a date. */
export function ageOn(dob: string, at = new Date()): number {
  const [y, m, d] = dob.split('-').map(Number);
  let age = at.getFullYear() - y;
  if (at.getMonth() + 1 < m || (at.getMonth() + 1 === m && at.getDate() < d)) age--;
  return age;
}

/** The user's age, or null when the date of birth is missing, malformed or in the future. */
export function ageOf(p: Profile, at = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dob)) return null;
  const a = ageOn(p.dob, at);
  return Number.isFinite(a) && a >= 0 && a <= 120 ? a : null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "27 Dec 2007" for a stored YYYY-MM-DD date of birth, or '' when it is not a date. */
export function dobLabel(dob: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
}

/** What still has to be filled in before a calorie limit can be worked out. */
export function missingFields(p: Profile, at = new Date()): string[] {
  const out: string[] = [];
  if (ageOf(p, at) === null) out.push('date of birth');
  if (!p.sex) out.push('sex');
  if (!inRange(p.heightCm, HEIGHT_RANGE)) out.push('height');
  if (!inRange(p.weightKg, WEIGHT_RANGE)) out.push('weight');
  return out;
}

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

// Adult cut-offs are a rough guide at 18; a clinician may use BMI-for-age instead.
export function bmiGuidance(b: number): string {
  if (b < 18.5)
    return 'Below the usual healthy range. Eating enough matters more than cutting calories, so FITPILOT will not set a deficit.';
  if (b < 25)
    return 'In the usual healthy range. Any fat-loss target here should be small and slow. Track waist, strength and photos alongside weight.';
  return 'Above the usual healthy range. Aim for slow change, about 0.25–0.5 kg a week, and eat enough protein.';
}
