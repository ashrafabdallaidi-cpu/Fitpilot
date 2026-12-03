import { ageOf, bmi, inRange, getProfile, HEIGHT_RANGE, WEIGHT_RANGE, type Activity, type Goal, type Profile, type Sex } from './data/profile';
import { load, save } from './store';

// All of this is an estimate worked out from what the user typed on the Profile screen.
// It is general guidance, not medical advice.

export const ACTIVITY: Record<Activity, { label: string; factor: number }> = {
  sedentary: { label: 'Mostly sitting, little or no exercise', factor: 1.2 },
  light: { label: 'Light: exercise 1–3 days a week', factor: 1.375 },
  moderate: { label: 'Moderate: exercise 3–5 days a week', factor: 1.55 },
  active: { label: 'Very active: hard exercise 6–7 days a week or a physical job', factor: 1.725 },
};

export const GOALS: Record<Goal, string> = {
  lose: 'Lose fat slowly',
  maintain: 'Stay the same weight',
  gain: 'Build muscle (small surplus)',
};

/** Mifflin-St Jeor resting energy in kcal a day. "Other" uses the midpoint of the two constants. */
export function bmr(sex: Sex, kg: number, cm: number, age: number): number {
  const base = 10 * kg + 6.25 * cm - 5 * age;
  return base + (sex === 'male' ? 5 : sex === 'female' ? -161 : -78);
}

const round10 = (n: number) => Math.round(n / 10) * 10;
const ceil10 = (n: number) => Math.ceil(n / 10) * 10;
const SEX_FLOOR: Record<Sex, number> = { male: 1500, female: 1200, other: 1350 };
const KCAL_PER_KG = 7700;

export interface CaloriePlan {
  bmr: number; // resting energy
  maintenance: number; // estimated kcal to stay the same weight
  limit: number; // suggested daily limit
  deficit: number; // maintenance minus limit; negative means a surplus
  weeklyKg: number; // expected change a week; negative means loss
  floor: number; // lowest limit FITPILOT suggests
  bmi: number;
  age: number;
  protein: [number, number]; // grams a day
  notes: string[];
}

export function proteinTarget(kg: number, goal: Goal): [number, number] {
  const [lo, hi] = goal === 'maintain' ? [1.2, 1.6] : [1.6, 2.0];
  return [Math.round(kg * lo), Math.round(kg * hi)];
}

/** Null until date of birth, sex, height and weight are all filled in and sensible. */
export function caloriePlan(p: Profile, at = new Date()): CaloriePlan | null {
  const age = ageOf(p, at);
  if (age === null || age < 13 || !p.sex || !inRange(p.heightCm, HEIGHT_RANGE) || !inRange(p.weightKg, WEIGHT_RANGE)) return null;
  const kg = p.weightKg, cm = p.heightCm;
  const rest = bmr(p.sex, kg, cm, age);
  const maintenance = Math.round(rest * ACTIVITY[p.activity].factor);
  const b = bmi(kg, cm);
  const notes: string[] = [];

  let deficit = 0;
  if (p.goal === 'lose') {
    if (age < 18) notes.push('Under 18: FITPILOT does not set a weight-loss target. Ask a doctor or dietitian before cutting calories.');
    else if (b < 18.5) notes.push('Your BMI is below the usual healthy range, so FITPILOT keeps your limit at maintenance instead of cutting calories.');
    else {
      // Gentle for people already in the healthy range, larger only when BMI is high. Never more than 500 kcal a day.
      const pct = b < 23 ? 0.1 : b < 27 ? 0.15 : 0.2;
      deficit = Math.min(Math.round(maintenance * pct), 500);
    }
  } else if (p.goal === 'gain') {
    deficit = -Math.min(Math.round(maintenance * 0.1), 300);
  }

  const floor = Math.max(Math.round(rest), SEX_FLOOR[p.sex]);
  let limit = round10(maintenance - deficit);
  if (deficit > 0 && limit < floor) {
    limit = ceil10(floor);
    notes.push(`Raised to ${limit} kcal, the lowest FITPILOT suggests for your size.`);
  }
  deficit = maintenance - limit;

  return {
    bmr: Math.round(rest), maintenance, limit, deficit,
    weeklyKg: Math.round(((-deficit * 7) / KCAL_PER_KG) * 100) / 100 || 0, // "|| 0" turns -0 into 0
    floor, bmi: Math.round(b * 10) / 10, age, protein: proteinTarget(kg, p.goal), notes,
  };
}

// The limit the user actually runs on: the suggestion by default, or a number they set themselves.
export const LIMIT_MIN = 1000;
export const LIMIT_MAX = 6000;
export interface LimitSetting { mode: 'auto' | 'custom'; value: number | null }

export const limitSetting = (): LimitSetting => ({ mode: 'auto', value: null, ...load<Partial<LimitSetting>>('calorieLimit', {}) });
export const setCustomLimit = (kcal: number) => save('calorieLimit', { mode: 'custom', value: Math.round(kcal) });
export const resetLimitToSuggested = () => save('calorieLimit', { mode: 'auto', value: null });

/** Daily calorie limit in kcal, or null when there is no custom number and the profile is incomplete. */
export function dailyLimit(p: Profile = getProfile(), at = new Date()): number | null {
  const s = limitSetting();
  if (s.mode === 'custom' && s.value !== null && s.value >= LIMIT_MIN && s.value <= LIMIT_MAX) return s.value;
  return caloriePlan(p, at)?.limit ?? null;
}

/**
 * Calories burnt in a home strength session, above resting: (MET - 1) x kg x hours.
 * MET values are from the Compendium of Physical Activities: light resistance training 3.5,
 * moderate-to-hard circuits about 4.5, vigorous effort 6.0. Effort comes from the 1–10 difficulty
 * the user gave their sets.
 */
export function strengthMet(avgRpe: number | null): number {
  if (avgRpe === null) return 4.5;
  return avgRpe < 5 ? 3.5 : avgRpe < 8 ? 4.5 : 6.0;
}

export function strengthKcal(kg: number | null, minutes: number, avgRpe: number | null): number {
  if (kg === null || !(kg > 0) || !(minutes > 0)) return 0;
  return Math.round((strengthMet(avgRpe) - 1) * kg * (minutes / 60));
}
