import { beforeEach, describe, expect, it } from 'vitest';
import { exercises, schedule } from './data/program';
import { howTo } from './data/instructions';
import { buildSteps } from './steps';
import { allSets, logSet } from './log';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('workout steps', () => {
  it('builds Tuesday week 1 as 18 sets, two per exercise', () => {
    const steps = buildSteps(schedule[2], 1);
    expect(steps).toHaveLength(18);
    expect(steps.every((s) => s.total === 2)).toBe(true);
  });
  it('treats planks and neck holds as timed, push-ups as counted', () => {
    const steps = buildSteps(schedule[2], 1);
    expect(steps.find((s) => s.ex.id === 'plank')).toMatchObject({ timed: 45, hi: 45 });
    expect(steps.find((s) => s.ex.id === 'neck-flexion')?.timed).toBe(10);
    expect(steps.find((s) => s.ex.id === 'knee-pushup')?.timed).toBeNull();
  });
  it('has written instructions and safety for every exercise', () => {
    for (const e of exercises) expect(howTo[e.id]?.every((t) => t.length > 5)).toBe(true);
  });
});

describe('set log', () => {
  it('flags a personal record only after an earlier set exists', () => {
    const base = { exerciseId: 'pushup', seconds: null, weightKg: null, difficulty: 7, source: 'manual' as const };
    expect(logSet({ ...base, reps: 8 }).record).toBe(false);
    expect(logSet({ ...base, reps: 10 }).record).toBe(true);
    expect(logSet({ ...base, reps: 9 }).record).toBe(false);
    expect(allSets()).toHaveLength(3);
  });
});
