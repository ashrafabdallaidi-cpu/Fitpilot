import { beforeEach, describe, expect, it } from 'vitest';
import { addMeasurement, latestValues, measurements, mergeCloudMeasurements, parseMeasurements } from './measure';
import { getProfile } from './data/profile';
import { isoToday } from './log';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('measurements on the profile', () => {
  it('starts empty and shows the latest value of each measurement once saved', () => {
    expect(latestValues()).toEqual({});
    addMeasurement({ weight: 55, chest: 88 });
    expect(latestValues()).toEqual({ weight: 55, chest: 88 });
  });
  it('replaces a value when it is edited the same day', () => {
    addMeasurement({ chest: 88, waist: 70 });
    addMeasurement({ chest: 89 });
    expect(latestValues()).toEqual({ chest: 89, waist: 70 });
  });
  it('a saved weight becomes the profile weight', () => {
    addMeasurement({ weight: 56.5 });
    expect(getProfile().weightKg).toBe(56.5);
  });
  it('accepts commas, skips blank boxes and rounds to one decimal', () => {
    expect(parseMeasurements({ weight: '55,25', chest: '', waist: ' 70 ' })).toEqual({ values: { weight: 55.3, waist: 70 }, error: null });
  });
  it('restores saved measurements from the cloud onto an empty phone', () => {
    const added = mergeCloudMeasurements([
      { measured_on: '2026-12-04', weight_kg: '57.0', chest_cm: 86, waist_cm: 72, hip_cm: 89, arm_cm: null },
      { measured_on: '2026-12-05', weight_kg: 57, chest_cm: null },
    ]);
    expect(added).toBe(true);
    expect(measurements()).toEqual([
      { date: '2026-12-04', weight: 57, chest: 86, waist: 72, hip: 89 },
      { date: '2026-12-05', weight: 57 },
    ]);
    expect(latestValues()).toEqual({ weight: 57, chest: 86, waist: 72, hip: 89 });
  });
  it('keeps what is on the phone and only fills the gaps from the cloud', () => {
    addMeasurement({ chest: 90 });
    mergeCloudMeasurements([{ measured_on: isoToday(), chest_cm: 80, waist_cm: 70 }]);
    expect(latestValues()).toEqual({ chest: 90, waist: 70 });
    expect(measurements()).toHaveLength(1);
  });
  it('ignores empty or unreadable cloud rows', () => {
    expect(mergeCloudMeasurements([{ measured_on: '2026-12-01', weight_kg: null }, { weight_kg: 60 }, { measured_on: '2026-12-02', chest_cm: 'abc' }])).toBe(false);
    expect(measurements()).toEqual([]);
  });
  it('asks for at least one number', () => {
    expect(parseMeasurements({}).error).toBe('Enter at least one measurement.');
    expect(parseMeasurements({ chest: '  ' }).error).toBe('Enter at least one measurement.');
  });
  it('rejects numbers that cannot be right, and says which one', () => {
    expect(parseMeasurements({ weight: '5' }).error).toMatch(/Weight must be a number between 30 and 200 kg/);
    expect(parseMeasurements({ arm: '900' }).error).toMatch(/Arm \(flexed\) must be a number between 5 and 300 cm/);
    expect(parseMeasurements({ neck: 'abc' }).error).toMatch(/Neck must be/);
  });
});
