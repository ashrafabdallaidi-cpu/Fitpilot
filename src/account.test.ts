import { beforeEach, describe, expect, it } from 'vitest';
import { cleanStored, displayUsername, hydrateFromUser, loginEmail, validUsername } from './account';
import { emptyProfile, getProfile, saveProfile } from './data/profile';
import { load } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const user = (fp: unknown) => ({ user_metadata: { fp_profile: fp } }) as never;

describe('username accounts', () => {
  it('turns a username into the address Supabase needs, and back', () => {
    expect(loginEmail('  Ashraf_K ', 'x.com')).toBe('ashraf_k@x.com');
    expect(loginEmail('me@mail.com', 'x.com')).toBe('me@mail.com');
    expect(displayUsername('ashraf_k@x.com', 'x.com')).toBe('ashraf_k');
    expect(displayUsername('me@mail.com', 'x.com')).toBe('me@mail.com');
    expect(displayUsername(undefined, 'x.com')).toBe('');
  });
  it('accepts sensible usernames only', () => {
    expect(validUsername('ashraf')).toBe(true);
    expect(validUsername('Ash.raf-2')).toBe(true);
    expect(validUsername('ab')).toBe(false);
    expect(validUsername('has space')).toBe(false);
    expect(validUsername('a'.repeat(21))).toBe(false);
  });
  it('keeps only well-formed stored details', () => {
    const s = cleanStored({ name: 'Sam', dob: '2007-12-27', sex: 'robot', heightCm: '170', weightKg: 61, goal: 'gain', programStart: 'soon' });
    expect(s).toMatchObject({ name: 'Sam', dob: '2007-12-27', sex: '', heightCm: null, weightKg: 61, goal: 'gain', activity: 'light' });
    expect(s.programStart).toBeUndefined();
    expect(cleanStored(null).name).toBe('');
  });
  it('puts the account details on a phone that has none, with the same birth date', () => {
    hydrateFromUser(user({ name: 'Sam', dob: '2007-12-27', sex: 'male', heightCm: 165, weightKg: 55, programStart: '2026-12-01' }));
    expect(getProfile()).toMatchObject({ name: 'Sam', dob: '2007-12-27', sex: 'male', heightCm: 165, weightKg: 55 });
    expect(load<string | null>('start', null)).toBe('2026-12-01');
  });
  it('does not overwrite details already on the phone', () => {
    saveProfile({ ...emptyProfile, name: 'Local', dob: '2000-01-01', sex: 'female', heightCm: 160, weightKg: 50 });
    hydrateFromUser(user({ name: 'Cloud', dob: '2007-12-27', sex: 'male', heightCm: 165, weightKg: 55 }));
    expect(getProfile().name).toBe('Local');
  });
});
