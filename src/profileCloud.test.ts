import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { emptyProfile, getProfile } from './data/profile';
import { addMeasurement } from './measure';
import { profileFrom, pullProfile, pushProfile } from './profileCloud';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const row = { full_name: 'Test Person', date_of_birth: '2007-12-27', gender: 'male', height_cm: 163.8, weight_kg: 58, experience: 'beginner', running_ability: 'jog 2 min', units: 'metric' };
const meta = { fp_goal: 'lose', fp_activity: 'moderate', fp_conditions: 'asthma', fp_onboarded: true };

function fake(data: unknown, user: unknown = { user_metadata: meta }) {
  const calls: { updates: unknown[]; inserts: unknown[]; meta: unknown[] } = { updates: [], inserts: [], meta: [] };
  const sb = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data, error: null }) }) }),
      update: (r: unknown) => ({ eq: () => ({ select: async () => { calls.updates.push(r); return { data: data ? [{ id: 'u1' }] : [], error: null }; } }) }),
      insert: async (r: unknown) => { calls.inserts.push(r); return { error: null }; },
    }),
    auth: {
      getUser: async () => ({ data: { user }, error: null }),
      updateUser: async (x: unknown) => { calls.meta.push(x); return { error: null }; },
    },
  } as unknown as SupabaseClient;
  return { sb, calls };
}

describe('profile on Supabase', () => {
  it('turns the account data into a profile', () => {
    const p = profileFrom(row, meta, emptyProfile);
    expect(p).toMatchObject({ name: 'Test Person', dob: '2007-12-27', sex: 'male', heightCm: 163.8, weightKg: 58, goal: 'lose', activity: 'moderate', conditions: 'asthma', onboarded: true });
  });
  it('treats a new account as not yet set up', () => {
    const p = profileFrom(null, { full_name: 'Sign Up Name' }, emptyProfile);
    expect(p.onboarded).toBe(false);
    expect(p.name).toBe('Sign Up Name');
    expect(p.dob).toBe('');
    expect(p.heightCm).toBeNull();
  });
  it('ignores values it does not recognise', () => {
    const p = profileFrom({ gender: 'robot', height_cm: 'abc', units: 'furlongs' }, { fp_goal: 'fly', fp_activity: 'x' }, emptyProfile);
    expect(p).toMatchObject({ sex: '', heightCm: null, units: 'metric', goal: 'maintain', activity: 'light' });
  });
  it('loads the profile into this account on the phone', async () => {
    const { sb } = fake(row);
    expect(await pullProfile(sb, 'u1')).toBeNull();
    expect(getProfile()).toMatchObject({ name: 'Test Person', onboarded: true, goal: 'lose' });
  });
  it('keeps a weight entered under Progress until it has uploaded', async () => {
    addMeasurement({ weight: 61 });
    const { sb } = fake(row);
    await pullProfile(sb, 'u1');
    expect(getProfile().weightKg).toBe(61);
  });
  it('saves to the account, updating the row and the account details', async () => {
    const { sb, calls } = fake(row);
    const mine = { ...emptyProfile, name: ' Ann ', dob: '2007-12-27', sex: 'female' as const, heightCm: 165, weightKg: 55, goal: 'gain' as const, activity: 'active' as const, conditions: ' none ', onboarded: true };
    expect(await pushProfile(sb, 'u1', mine)).toBeNull();
    expect(calls.updates[0]).toMatchObject({ full_name: 'Ann', date_of_birth: '2007-12-27', gender: 'female', height_cm: 165, weight_kg: 55 });
    expect(calls.inserts).toHaveLength(0);
    expect(calls.meta[0]).toEqual({ data: { full_name: 'Ann', fp_goal: 'gain', fp_activity: 'active', fp_conditions: 'none', fp_onboarded: true } });
  });
  it('creates the row when the account has none yet', async () => {
    const { sb, calls } = fake(null);
    expect(await pushProfile(sb, 'u9', { ...emptyProfile, name: 'New', onboarded: true })).toBeNull();
    expect(calls.inserts[0]).toMatchObject({ id: 'u9', full_name: 'New' });
  });
  it('reports an error instead of pretending it saved', async () => {
    const sb = { from: () => ({ update: () => ({ eq: () => ({ select: async () => ({ data: null, error: { message: 'row level security' } }) }) }) }) } as unknown as SupabaseClient;
    expect(await pushProfile(sb, 'u1', { ...emptyProfile, onboarded: true })).toBe('row level security');
  });
});
