import { describe, expect, it } from 'vitest';
import { exercises, isGym, mmss, phaseOf, plan, runIntervals, schedule } from './program';
import { ageOn, bmi } from './profile';

describe('profile maths', () => {
  it('computes age around the birthday', () => {
    expect(ageOn('2008-03-15', new Date(2026, 2, 14))).toBe(17);
    expect(ageOn('2008-03-15', new Date(2026, 2, 15))).toBe(18);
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
  it('keeps gym equipment out of the built-in plan', () => {
    for (const week of [1, 5, 9]) for (const day of schedule) for (const g of plan(day, week, 10)) for (const e of g.items) expect(isGym(e)).toBe(false);
  });
  it('can plan a back day at home', () => {
    expect(plan({ title: 'Back', run: false, groups: ['back'] }, 1)[0].items.length).toBe(2);
  });
  it('has the gym exercises with their set and rep targets', () => {
    const sets = (id: string) => exercises.find((e) => e.id === id)?.sets;
    expect(sets('db-goblet-squat')).toBe('3 × 12–15');
    expect(sets('incline-db-press')).toBe('3 × 10–12');
    expect(sets('lat-pulldown')).toBe('3 × 10–12');
    expect(sets('db-shoulder-press')).toBe('3 × 10–12');
    expect(sets('seated-cable-row')).toBe('3 × 10–12');
    expect(sets('side-plank')).toBe('3 × 30–45 s per side');
  });
  it('has unique exercise ids', () => {
    expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length);
  });
});
