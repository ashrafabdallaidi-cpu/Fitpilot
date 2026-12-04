import { beforeEach, describe, expect, it } from 'vitest';
import { exercises } from './data/program';
import { allSets, isoToday } from './log';
import { workoutLog, confirmWorkout } from './workouts';
import { registerTicks, tickDone, tickOf, untickDone } from './ticks';
import { daySummary } from './report';
import { load, save, setStoreScope } from './store';

beforeEach(() => {
  const m = new Map<string, string>();
  setStoreScope(null);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } },
  });
});

const ex = (id: string) => exercises.find((e) => e.id === id)!;

describe('checking an exercise off', () => {
  it('logs the prescribed sets for today so they show in the stats', () => {
    tickDone(ex('knee-pushup'), 6, 55); // 3 × 8–12
    expect(tickOf('knee-pushup')).toBeDefined();
    const sets = allSets().filter((s) => s.exerciseId === 'knee-pushup');
    expect(sets).toHaveLength(3);
    expect(sets.every((s) => s.reps === 8 && s.date === isoToday())).toBe(true);
    expect(workoutLog()).toHaveLength(1);
    const day = daySummary(isoToday());
    expect(day.sets).toBe(3);
    expect(day.workouts).toBe(1);
    expect(day.burnedKcal).toBeGreaterThan(0);
  });
  it('uses the foundation-week cap on sets', () => {
    tickDone(ex('knee-pushup'), 1, 55);
    expect(allSets()).toHaveLength(2);
  });
  it('logs a hold in seconds', () => {
    tickDone(ex('plank'), 6, 55);
    expect(allSets().every((s) => s.reps === 0 && (s.seconds ?? 0) > 0)).toBe(true);
  });
  it('unchecking removes what the check added, and remembers to delete it in Supabase', () => {
    tickDone(ex('knee-pushup'), 6, 55);
    save('sets', allSets().map((s) => ({ ...s, uid: `u-${s.at}` }))); // as if already uploaded
    untickDone('knee-pushup');
    expect(tickOf('knee-pushup')).toBeUndefined();
    expect(allSets()).toHaveLength(0);
    expect(workoutLog()).toHaveLength(0);
    const gone = load<{ ids: string[]; dates: string[] }>('deleted', { ids: [], dates: [] });
    expect(gone.ids).toHaveLength(3);
    expect(gone.dates).toEqual([isoToday()]);
  });
  it('leaves exercises done inside a longer workout alone', () => {
    const startedAt = Date.now();
    const sets = ['pushup', 'plank'].map((id, i) => ({ exerciseId: id, reps: 10, seconds: null, weightKg: null, difficulty: null, source: 'voice' as const, at: startedAt + i }));
    confirmWorkout({ startedAt, title: 'Chest and core', sets }, 20, 55);
    registerTicks(sets, startedAt, false);
    expect(tickOf('pushup')?.owns).toBe(false);
    untickDone('pushup');
    expect(allSets()).toHaveLength(2);
    expect(workoutLog()).toHaveLength(1);
  });
  it('a workout finished by the coach checks its exercises off', () => {
    const startedAt = Date.now();
    const sets = [{ exerciseId: 'knee-pushup', reps: 12, seconds: null, weightKg: null, difficulty: null, source: 'voice' as const, at: startedAt }];
    registerTicks(sets, startedAt, true);
    expect(tickOf('knee-pushup')?.owns).toBe(true);
  });
});
