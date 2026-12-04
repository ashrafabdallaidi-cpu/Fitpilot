import { beforeEach, describe, expect, it } from 'vitest';
import { exercises } from './data/program';
import { allSets, isoToday } from './log';
import { daySummary } from './report';
import { workoutLog } from './workouts';
import { isDoneToday, markDone, undoDone } from './doneTicks';
import { save } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const wall = exercises.find((e) => e.id === 'wall-pushup')!;
const plank = exercises.find((e) => e.id === 'plank')!;

describe('the Done checkbox', () => {
  it('counts the exercise in today’s stats', () => {
    expect(isDoneToday('wall-pushup')).toBe(false);
    markDone(wall, 1);
    expect(isDoneToday('wall-pushup')).toBe(true);
    const d = daySummary(isoToday());
    expect(d.sets).toBe(2);       // week 1 caps at 2 sets
    expect(d.reps).toBe(20);      // the low end of 10–15, twice
    expect(d.workouts).toBe(1);
    expect(workoutLog()).toHaveLength(1);
  });
  it('does not count the same exercise twice in a day', () => {
    markDone(wall, 1);
    markDone(wall, 1);
    expect(allSets()).toHaveLength(2);
    expect(workoutLog()).toHaveLength(1);
  });
  it('logs a hold as time, not reps', () => {
    markDone(plank, 1);
    const sets = allSets();
    expect(sets.every((s) => s.reps === 0 && s.seconds === 45)).toBe(true);
  });
  it('can be taken back before it is uploaded', () => {
    markDone(wall, 1);
    expect(undoDone('wall-pushup')).toBe(true);
    expect(isDoneToday('wall-pushup')).toBe(false);
    expect(allSets()).toHaveLength(0);
    expect(workoutLog()).toHaveLength(0);
  });
  it('stays once it has been uploaded', () => {
    markDone(wall, 1);
    const sets = allSets().map((s, i) => ({ ...s, uid: `u${i}` }));
    save('sets', sets);
    save('synced', sets.map((s) => s.uid));
    expect(undoDone('wall-pushup')).toBe(false);
    expect(isDoneToday('wall-pushup')).toBe(true);
    expect(allSets()).toHaveLength(2);
  });
});
