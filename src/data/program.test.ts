import { describe, expect, it } from 'vitest';
import { exercises, mmss, phaseOf, plan, runIntervals, schedule } from './program';
import { ageOn, bmi } from './profile';

describe('profile maths', () => {
  it('computes age around the birthday', () => {
    expect(ageOn('2007-12-27', new Date(2026, 11, 1))).toBe(18);
    expect(ageOn('2007-12-27', new Date(2026, 11, 27))).toBe(19);
  });
  it('computes BMI', () => {
    expect(bmi(55, 163.8)).toBeCloseTo(20.5, 1);
  });
});

describe('programme', () => {
  it('splits 12 weeks into three phases', () => {
    expect([phaseOf(1).id, phaseOf(4).id, phaseOf(5).id, phaseOf(8).id, phaseOf(9).id, phaseOf(12).id]).toEqual([1, 1, 2, 2, 3, 3]);
  });
  it('builds run intervals that progress and stay sane', () => {
    expect(runIntervals(1)).toEqual({ jog: 60, walk: 120, rounds: 8 });
    expect(runIntervals(12).jog).toBeGreaterThan(runIntervals(1).jog);
    expect(runIntervals(12).walk).toBeGreaterThanOrEqual(60);
    expect(mmss(125)).toBe('2:05');
  });
  it('never trains the same muscle group on consecutive days', () => {
    schedule.forEach((day, i) => {
      const next = schedule[(i + 1) % 7];
      expect(day.groups.filter((g) => next.groups.includes(g))).toEqual([]);
    });
  });
  it('respects the phase difficulty cap', () => {
    for (const week of [1, 5, 9]) {
      const cap = phaseOf(week).levelCap;
      for (const day of schedule) for (const g of plan(day, week)) for (const e of g.items) expect(e.level).toBeLessThanOrEqual(cap);
    }
  });
  it('uses only home equipment', () => {
    const allowed = ['none', 'backpack', 'jug', 'chair', 'towel', 'stairs'];
    expect(exercises.every((e) => allowed.includes(e.gear))).toBe(true);
  });
});
