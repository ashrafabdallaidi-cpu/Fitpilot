import { describe, expect, it } from 'vitest';
import { emptyProfile, ageOf, type Profile } from './profile';
import { fromMeta, fromRow, mergeCloud, metaOf } from './profileCloud';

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
