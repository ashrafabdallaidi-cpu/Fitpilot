import { describe, expect, it } from 'vitest';
import { formFrom, hasBodyMeasurements, latestValues, mergeRemote, readMeasureForm, type Measurement } from './measure';

const list: Measurement[] = [
  { date: '2026-11-01', weight: 60, waist: 74, chest: 85 },
  { date: '2026-12-01', weight: 58, waist: 72 },
];

describe('latest measurements', () => {
  it('takes the newest value of each measurement, wherever it was recorded', () => {
    const l = latestValues(list);
    expect(l.waist).toEqual({ value: 72, date: '2026-12-01' });
    expect(l.chest).toEqual({ value: 85, date: '2026-11-01' });
    expect(l.weight?.value).toBe(58);
    expect(l.hip).toBeUndefined();
  });

  it('does not count weight alone as body measurements', () => {
    expect(hasBodyMeasurements(latestValues([{ date: '2026-12-01', weight: 58 }]))).toBe(false);
    expect(hasBodyMeasurements(latestValues(list))).toBe(true);
  });

  it('fills the form with the saved numbers, or the profile weight when none is saved', () => {
    expect(formFrom(latestValues(list), 99)).toMatchObject({ weight: '58', waist: '72', chest: '85' });
    expect(formFrom({}, 58)).toEqual({ weight: '58' });
    expect(formFrom({}, null)).toEqual({});
  });
});

describe('reading the measurements form', () => {
  const none = latestValues([]);

  it('needs at least one number', () => {
    expect(readMeasureForm({}, none).error).toBe('Enter at least one measurement.');
    expect(readMeasureForm({ weight: '58' }, latestValues([{ date: '2026-12-01', weight: 58 }])).error).toBe('Enter at least one measurement.');
  });

  it('accepts a decimal comma and keeps only what is new', () => {
    const r = readMeasureForm({ chest: '86,5', waist: '72', weight: '58' }, latestValues(list));
    expect(r.error).toBeNull();
    expect(r.values).toEqual({ chest: 86.5 });
  });

  it('reports no change when every number matches what is saved', () => {
    const r = readMeasureForm({ waist: '72', chest: '85' }, latestValues(list));
    expect(r.unchanged).toBe(true);
    expect(r.values).toEqual({});
  });

  it('rejects text, zero, negative and impossible numbers', () => {
    expect(readMeasureForm({ waist: 'abc' }, none).error).toMatch(/Waist/);
    expect(readMeasureForm({ waist: '0' }, none).error).toMatch(/Waist/);
    expect(readMeasureForm({ waist: '-5' }, none).error).toMatch(/Waist/);
    expect(readMeasureForm({ chest: '860' }, none).error).toMatch(/too large/);
    expect(readMeasureForm({ weight: '5' }, none).error).toMatch(/Weight must be between/);
  });
});

describe('measurements saved on the account', () => {
  it('adds what this phone is missing and never replaces what it has', () => {
    const rows = [
      { measured_on: '2026-12-01', weight_kg: 57, chest_cm: 86, waist_cm: null },
      { measured_on: '2026-10-01', waist_cm: 76, hip_cm: '90' },
    ];
    const out = mergeRemote(list, rows);
    expect(out.map((m) => m.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01']);
    expect(out[0]).toEqual({ date: '2026-10-01', waist: 76, hip: 90 });
    expect(out[2]).toMatchObject({ weight: 58, waist: 72, chest: 86 }); // weight kept; chest was missing on that day
    expect(list[1]).toEqual({ date: '2026-12-01', weight: 58, waist: 72 }); // the input is not changed
  });

  it('ignores rows without a date or usable numbers', () => {
    expect(mergeRemote([], [{ weight_kg: 60 }, { measured_on: '2026-12-01', weight_kg: 'x', chest_cm: 0 }])).toEqual([]);
  });
});
