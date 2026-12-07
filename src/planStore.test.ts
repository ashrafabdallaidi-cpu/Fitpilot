import { beforeEach, describe, expect, it } from 'vitest';
import { schedule } from './data/program';
import { planFromMeta } from './data/planCloud';
import { autoTitle, backToBack, getSchedule, isCustomPlan, resetPlan, savePlan, validPlan } from './planStore';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const edited = () => schedule.map((d, i) => (i === 3 ? { title: 'Chest day', run: false, groups: ['chest' as const] } : d));

describe('the weekly plan', () => {
  it('is the built-in plan until it is edited', () => {
    expect(getSchedule()).toBe(schedule);
    expect(isCustomPlan()).toBe(false);
  });
  it('keeps an edited plan, and the reset brings the original back', () => {
    savePlan(edited());
    expect(isCustomPlan()).toBe(true);
    expect(getSchedule()[3].title).toBe('Chest day');
    resetPlan();
    expect(isCustomPlan()).toBe(false);
    expect(getSchedule()).toBe(schedule);
  });
  it('refuses a plan that is the wrong shape', () => {
    expect(validPlan(schedule.slice(0, 6))).toBe(false);
    expect(validPlan(schedule.map((d) => ({ ...d, groups: ['legs'] })))).toBe(false);
    expect(validPlan(schedule.map((d) => ({ ...d, title: '' })))).toBe(false);
    savePlan(schedule.slice(0, 3));
    expect(isCustomPlan()).toBe(false);
  });
  it('names a day for you when you do not', () => {
    expect(autoTitle({ run: true, groups: ['glutes'] })).toBe('Jog and glutes');
    expect(autoTitle({ run: true, groups: [] })).toBe('Jog and running practice');
    expect(autoTitle({ run: false, groups: ['chest', 'triceps', 'biceps', 'core', 'neck'] })).toBe('Chest, triceps, biceps, core and neck');
    expect(autoTitle({ run: false, groups: ['chest', 'glutes', 'biceps', 'triceps', 'forearms', 'shoulders', 'neck'] })).toBe('Full body');
    expect(autoTitle({ run: false, groups: [] })).toBe('Active recovery: walk and stretch');
  });
  it('the built-in plan never repeats a muscle group on back-to-back days', () => {
    expect(backToBack(schedule)).toEqual([]);
  });
  it('warns when an edit puts one muscle group on two days in a row, including Saturday into Sunday', () => {
    const p = schedule.map((d, i) => (i === 3 ? { ...d, groups: ['chest' as const] } : d));
    expect(backToBack(p)).toEqual([{ day: 2, next: 3, groups: ['chest'] }]);
    const wrap = schedule.map((d, i) => (i === 0 ? { ...d, groups: ['neck' as const] } : d)); // Saturday has neck work too
    expect(backToBack(wrap)).toEqual([{ day: 6, next: 0, groups: ['neck'] }]);
  });
  it('is read back from the account record, and ignored if it is damaged', () => {
    expect(planFromMeta({ fp_plan: edited() })).toEqual(edited());
    expect(planFromMeta({ fp_plan: [1, 2, 3] })).toBeNull();
    expect(planFromMeta(undefined)).toBeNull();
  });
});
