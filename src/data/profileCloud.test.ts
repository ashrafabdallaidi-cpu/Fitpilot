import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { emptyProfile, ageOf, type Profile } from './profile';
import { fromMeta, fromRow, mergeCloud, metaOf, pullProfile } from './profileCloud';
import { addMeasurement, latestValues, measurements } from '../measure';

const me: Profile = {
  ...emptyProfile, name: 'Test Person', dob: '2007-12-27', sex: 'male', heightCm: 165, weightKg: 55,
  activity: 'moderate', goal: 'gain', conditions: 'none', experience: 'beginner', runningAbility: 'jog 2 min', units: 'metric',
};

describe('details kept in the account', () => {
  it('round-trips every detail through the account record', () => {
    const back = fromMeta(metaOf(me) as Record<string, unknown>);
    expect(back).toEqual({
      name: 'Test Person', dob: '2007-12-27', sex: 'male', heightCm: 165, weightKg: 55, activity: 'moderate', goal: 'gain',
      conditions: 'none', experience: 'beginner', runningAbility: 'jog 2 min', units: 'metric',
    });
  });
  it('ignores values it does not understand instead of failing', () => {
    expect(fromMeta({ fp_profile: { sex: 'robot', heightCm: 'tall', goal: 'lose' } })).toEqual({ goal: 'lose' });
    expect(fromMeta(undefined)).toEqual({});
  });
  it('reads a profiles row and leaves empty columns out', () => {
    expect(fromRow({ full_name: 'A B', date_of_birth: '2000-01-02', gender: 'female', height_cm: '170.5', weight_kg: null, experience: '', units: 'imperial' }))
      .toEqual({ name: 'A B', dob: '2000-01-02', sex: 'female', heightCm: 170.5, units: 'imperial' });
    expect(fromRow(null)).toEqual({});
  });
  it('lets the table row win and the account record fill the gaps', () => {
    const merged = mergeCloud({ full_name: 'Row Name', height_cm: 180 }, metaOf(me) as Record<string, unknown>);
    expect(merged.name).toBe('Row Name');
    expect(merged.heightCm).toBe(180);
    expect(merged.dob).toBe('2007-12-27');
    expect(merged.goal).toBe('gain');
  });
  it('gives an age that moves up on the birthday, with no age stored anywhere', () => {
    expect(ageOf(me, new Date('2026-12-26T12:00:00'))).toBe(18);
    expect(ageOf(me, new Date('2026-12-27T12:00:00'))).toBe(19);
    expect(JSON.stringify(metaOf(me))).not.toMatch(/"age"/);
  });
});

describe('signing in again', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
    });
  });

  const user = { id: 'u1', user_metadata: {} } as unknown as User;
  const profileRow = { full_name: 'Test Person', date_of_birth: '2007-12-27', gender: 'male', height_cm: 165, weight_kg: 57 };
  const cloud = (body: { data: unknown; error: { message: string } | null }, session: unknown = { user: { id: 'u1' } }) => ({
    auth: { getSession: () => Promise.resolve({ data: { session } }) },
    from: (table: string) => ({
      select: () => ({
        eq: () => (table === 'profiles'
          ? { maybeSingle: () => Promise.resolve({ data: profileRow, error: null }) }
          : { order: () => Promise.resolve(body) }),
      }),
    }),
  }) as never;

  it('restores saved measurements and adds no new entry for today', async () => {
    await pullProfile(cloud({ data: [{ measured_on: '2026-12-04', weight_kg: 57, chest_cm: 86, waist_cm: 72, hip_cm: 89 }], error: null }), user);
    expect(measurements()).toEqual([{ date: '2026-12-04', weight: 57, chest: 86, waist: 72, hip: 89 }]);
    expect(latestValues()).toMatchObject({ chest: 86, waist: 72, hip: 89 });
  });
  it('starts the weight trend from the sign-up weight only when nothing is saved anywhere', async () => {
    await pullProfile(cloud({ data: [], error: null }), user);
    expect(measurements()).toHaveLength(1);
    expect(latestValues()).toEqual({ weight: 57 });
  });
  it('adds nothing when the saved measurements could not be read', async () => {
    await pullProfile(cloud({ data: null, error: { message: 'offline' } }), user);
    expect(measurements()).toEqual([]);
  });
  it('does nothing without a live sign-in, so empty anonymous answers are never taken for "no data"', async () => {
    await pullProfile(cloud({ data: [], error: null }, null), user);
    expect(measurements()).toEqual([]);
  });
  it('keeps measurements already on the phone', async () => {
    addMeasurement({ waist: 70 });
    await pullProfile(cloud({ data: [{ measured_on: '2026-12-04', chest_cm: 86 }], error: null }), user);
    expect(latestValues()).toMatchObject({ chest: 86, waist: 70 });
    expect(measurements()).toHaveLength(2);
  });
});
