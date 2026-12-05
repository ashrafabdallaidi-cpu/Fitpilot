import { beforeEach, describe, expect, it } from 'vitest';
import { ageOf, dobLabel, emptyProfile, firstName, getProfile, hasProfileData, missingFields, parseNum, saveProfile } from './data/profile';
import { addMeasurement } from './measure';
import { save } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('profile', () => {
  it('starts empty: the app has no built-in person', () => {
    expect(getProfile()).toEqual(emptyProfile);
    expect(hasProfileData(getProfile())).toBe(false);
    expect(missingFields(getProfile())).toEqual(['date of birth', 'sex', 'height', 'weight']);
  });
  it('keeps what the user saves, and merges later changes', () => {
    saveProfile({ name: 'Test Person', heightCm: 170 });
    saveProfile({ weightKg: 60 });
    expect(getProfile()).toMatchObject({ name: 'Test Person', heightCm: 170, weightKg: 60 });
    expect(firstName(getProfile())).toBe('Test');
    expect(hasProfileData(getProfile())).toBe(true);
  });
  it('reads a weight saved by an earlier version', () => {
    save('weightKg', 57);
    expect(getProfile().weightKg).toBe(57);
  });
  it('works out age around the birthday and rejects bad dates', () => {
    const p = { ...emptyProfile, dob: '2008-03-15' };
    expect(ageOf(p, new Date(2026, 2, 14))).toBe(17);
    expect(ageOf(p, new Date(2026, 2, 15))).toBe(18);
    expect(ageOf({ ...p, dob: '' })).toBeNull();
    expect(ageOf({ ...p, dob: '2999-01-01' })).toBeNull();
    expect(ageOf({ ...p, dob: 'not a date' })).toBeNull();
  });
  it('age follows the date of birth and rolls over on the birthday', () => {
    const p = { ...emptyProfile, dob: '2007-12-27' };
    expect(ageOf(p, new Date(2026, 11, 3))).toBe(18);
    expect(ageOf(p, new Date(2026, 11, 26))).toBe(18);
    expect(ageOf(p, new Date(2026, 11, 27))).toBe(19);
    expect(ageOf(p, new Date(2027, 0, 1))).toBe(19);
  });
  it('writes a date of birth in words', () => {
    expect(dobLabel('2007-12-27')).toBe('27 Dec 2007');
    expect(dobLabel('2008-03-05')).toBe('5 Mar 2008');
    expect(dobLabel('')).toBe('');
    expect(dobLabel('2008-13-01')).toBe('');
  });
  it('lists only what is still missing', () => {
    const p = { ...emptyProfile, dob: '2008-03-15', sex: 'male' as const, heightCm: 165 };
    expect(missingFields(p, new Date(2026, 11, 3))).toEqual(['weight']);
    expect(missingFields({ ...p, weightKg: 58 }, new Date(2026, 11, 3))).toEqual([]);
  });
  it('reads numbers typed with a comma', () => {
    expect(parseNum('58,5')).toBe(58.5);
    expect(parseNum(' 58 ')).toBe(58);
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
  });
  it('takes the weight from a saved measurement', () => {
    addMeasurement({ weight: 58, waist: 72 });
    expect(getProfile().weightKg).toBe(58);
    addMeasurement({ weight: 5 });
    expect(getProfile().weightKg).toBe(58);
  });
});
