import { beforeEach, describe, expect, it } from 'vitest';
import { addMeasurement, latestValues, parseMeasurements } from './measure';
import { getProfile } from './data/profile';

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
