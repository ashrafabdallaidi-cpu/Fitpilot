import { beforeEach, describe, expect, it } from 'vitest';
import { ACTIVITY, bmr, caloriePlan, dailyLimit, limitSetting, proteinTarget, resetLimitToSuggested, setCustomLimit, strengthKcal, strengthMet } from './calories';
import { emptyProfile, type Profile } from './data/profile';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const on = new Date(2026, 11, 3);
// An 18-year-old, 163.8 cm, 58 kg. These are test inputs only; the app has no built-in person.
const person = (o: Partial<Profile> = {}): Profile => ({
  ...emptyProfile, dob: '2008-03-15', sex: 'male', heightCm: 163.8, weightKg: 58, activity: 'light', goal: 'lose', ...o,
});

describe('calorie plan', () => {
  it('works out resting energy with Mifflin-St Jeor', () => {
    expect(bmr('male', 58, 163.8, 18)).toBeCloseTo(1518.75, 2);
    expect(bmr('female', 58, 163.8, 18)).toBeCloseTo(1352.75, 2);
  });
  it('suggests a gentle deficit for a healthy BMI', () => {
    const p = caloriePlan(person(), on)!;
    expect(p.age).toBe(18);
    expect(p.bmr).toBe(1519);
    expect(p.maintenance).toBe(2088);
    expect(p.limit).toBe(1880);
    expect(p.deficit).toBe(208);
    expect(p.weeklyKg).toBeCloseTo(-0.19, 2);
    expect(p.bmi).toBe(21.6);
    expect(p.protein).toEqual([93, 116]);
    expect(p.notes).toEqual([]);
  });
  it('moves with the activity level the user picks', () => {
    expect(caloriePlan(person({ activity: 'moderate' }), on)!.limit).toBe(2120);
    expect(caloriePlan(person({ activity: 'sedentary' }), on)!.limit).toBeLessThan(caloriePlan(person(), on)!.limit);
    const factors = Object.values(ACTIVITY).map((a) => a.factor);
    expect([...factors].sort((a, b) => a - b)).toEqual(factors);
  });
  it('keeps the limit at maintenance for maintain, and adds a small surplus for gain', () => {
    const keep = caloriePlan(person({ goal: 'maintain' }), on)!;
    expect(keep.limit).toBe(2090);
    expect(keep.weeklyKg).toBe(0);
    const gain = caloriePlan(person({ goal: 'gain' }), on)!;
    expect(gain.limit).toBe(2300);
    expect(gain.weeklyKg).toBeGreaterThan(0);
  });
  it('does not cut calories under BMI 18.5 or under 18', () => {
    const thin = caloriePlan(person({ weightKg: 48 }), on)!;
    expect(thin.deficit).toBeLessThanOrEqual(2);
    expect(thin.notes[0]).toMatch(/below the usual healthy range/);
    const young = caloriePlan(person({ dob: '2010-01-01' }), on)!;
    expect(young.deficit).toBeLessThanOrEqual(2);
    expect(young.notes[0]).toMatch(/Under 18/);
  });
  it('never goes below the minimum for the person', () => {
    const small = caloriePlan(person({ sex: 'female', weightKg: 45, heightCm: 155, dob: '1986-05-01', activity: 'sedentary' }), on)!;
    expect(small.limit).toBe(1200);
    expect(small.notes.join(' ')).toMatch(/Raised to 1200/);
  });
  it('caps a deficit at 500 kcal a day', () => {
    const big = caloriePlan(person({ weightKg: 110, heightCm: 175, activity: 'active' }), on)!;
    expect(big.deficit).toBeLessThanOrEqual(500);
    expect(big.deficit).toBeGreaterThan(0);
  });
  it('gives no plan until the profile is complete and sensible', () => {
    expect(caloriePlan(emptyProfile, on)).toBeNull();
    expect(caloriePlan(person({ weightKg: null }), on)).toBeNull();
    expect(caloriePlan(person({ sex: '' }), on)).toBeNull();
    expect(caloriePlan(person({ heightCm: 20 }), on)).toBeNull();
    expect(caloriePlan(person({ dob: '' }), on)).toBeNull();
  });
  it('sets protein by goal', () => {
    expect(proteinTarget(58, 'lose')).toEqual([93, 116]);
    expect(proteinTarget(58, 'maintain')).toEqual([70, 93]);
  });
});

describe('daily limit', () => {
  it('uses the suggestion until the user sets their own number', () => {
    expect(dailyLimit(person(), on)).toBe(1880);
    setCustomLimit(1700);
    expect(limitSetting()).toEqual({ mode: 'custom', value: 1700 });
    expect(dailyLimit(person(), on)).toBe(1700);
    resetLimitToSuggested();
    expect(dailyLimit(person(), on)).toBe(1880);
  });
  it('ignores a custom number that is out of range, and is null with no profile and no number', () => {
    setCustomLimit(400);
    expect(dailyLimit(person(), on)).toBe(1880);
    resetLimitToSuggested();
    expect(dailyLimit(emptyProfile, on)).toBeNull();
    setCustomLimit(1800);
    expect(dailyLimit(emptyProfile, on)).toBe(1800);
  });
});

describe('strength calories', () => {
  it('uses effort to pick the intensity', () => {
    expect(strengthMet(3)).toBe(3.5);
    expect(strengthMet(5)).toBe(4.5);
    expect(strengthMet(7.9)).toBe(4.5);
    expect(strengthMet(8)).toBe(6);
    expect(strengthMet(null)).toBe(4.5);
  });
  it('counts calories above resting from weight and minutes', () => {
    expect(strengthKcal(58, 30, 7)).toBe(102);
    expect(strengthKcal(58, 60, 9)).toBe(290);
  });
  it('gives no estimate without a weight or a time', () => {
    expect(strengthKcal(null, 30, 7)).toBe(0);
    expect(strengthKcal(58, 0, 7)).toBe(0);
  });
});
