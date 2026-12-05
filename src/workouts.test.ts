import { beforeEach, describe, expect, it } from 'vitest';
import { clearPending, confirmWorkout, defaultMinutes, pendingWorkout, savePending, summarise, workoutLog, type PendingSet } from './workouts';
import { allSets } from './log';
import { daySummary, history, lifetime, weekSummary } from './report';
import { isoToday } from './log';
import { saveRun } from './runs';
import { addFood, foods } from './nutrition';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

const set = (o: Partial<PendingSet> = {}): PendingSet => ({
  exerciseId: 'pushup', reps: 10, seconds: null, weightKg: null, difficulty: 7, source: 'manual', at: Date.now() - 2000, ...o,
});

describe('workout confirmation', () => {
  it('records how many exercises were done when told', () => {
    const start = Date.now() - 9000;
    const { workout } = confirmWorkout({ startedAt: start, title: 'Chest', sets: [set(), set({ exerciseId: 'knee-pushup' })] }, 20, 60, 3);
    expect(workout.exercises).toBe(3);
    expect(workoutLog()[0].exercises).toBe(3);
    const other = confirmWorkout({ startedAt: start + 1, title: 'Chest', sets: [set()] }, 20, 60).workout;
    expect(other.exercises).toBeUndefined();
  });
  it('counts nothing until the workout is confirmed', () => {
    const start = Date.now() - 5000;
    savePending({ startedAt: start, title: 'Chest', sets: [set(), set({ reps: 8 })] });
    expect(pendingWorkout()?.sets).toHaveLength(2);
    expect(allSets()).toHaveLength(0);
    expect(daySummary(isoToday()).sets).toBe(0);
    expect(daySummary(isoToday()).burnedKcal).toBe(0);
  });
  it('discarding leaves no trace in the stats', () => {
    savePending({ startedAt: Date.now() - 5000, title: 'Chest', sets: [set()] });
    clearPending();
    expect(pendingWorkout()).toBeNull();
    expect(allSets()).toHaveLength(0);
    expect(workoutLog()).toHaveLength(0);
  });
  it('confirming writes the sets and the calories once', () => {
    const p = { startedAt: Date.now() - 5000, title: 'Chest', sets: [set(), set({ reps: 12, difficulty: 8 }), set({ exerciseId: 'plank', reps: 0, seconds: 40, difficulty: 6 })] };
    const a = confirmWorkout(p, 30, 58);
    expect(a.already).toBe(false);
    expect(a.workout).toMatchObject({ sets: 3, reps: 22, minutes: 30, avgRpe: 7 });
    expect(a.workout.kcal).toBe(102);
    expect(a.records).toEqual(['pushup']);
    expect(allSets()).toHaveLength(3);
    const again = confirmWorkout(p, 30, 58);
    expect(again.already).toBe(true);
    expect(allSets()).toHaveLength(3);
    expect(workoutLog()).toHaveLength(1);
    const d = daySummary(isoToday());
    expect(d).toMatchObject({ sets: 3, workouts: 1, workoutMinutes: 30, workoutKcal: 102, burnedKcal: 102 });
  });
  it('records no calories when there is no weight', () => {
    expect(confirmWorkout({ startedAt: Date.now() - 5000, title: 'Legs', sets: [set()] }, 20, null).workout.kcal).toBe(0);
  });
  it('summarises sets and proposes a time the user can change', () => {
    expect(summarise([set({ difficulty: 6 }), set({ difficulty: null }), set({ difficulty: 9, reps: 5 })])).toEqual({ sets: 3, reps: 25, holdSeconds: 0, avgRpe: 7.5 });
    const t = 1_000_000;
    expect(defaultMinutes(t, [set({ at: t + 20 * 60000 })])).toBe(20);
    expect(defaultMinutes(t, [set({ at: t + 10_000 })])).toBe(1);
    expect(defaultMinutes(t, [set({ at: t + 600 * 60000 })])).toBe(120);
  });
});

describe('distance, calories and history', () => {
  it('adds up run and walk distance and calories burnt', () => {
    const t = Date.now();
    saveRun({ mode: 'run', startedAt: t - 3000, durationS: 1200, distanceM: 2500, avgPaceSec: 480, kcal: 145, route: [] });
    saveRun({ mode: 'walk', startedAt: t - 2000, durationS: 2400, distanceM: 3000, avgPaceSec: 800, kcal: 87, route: [] });
    confirmWorkout({ startedAt: t - 1000, title: 'Chest', sets: [set()] }, 30, 58);
    addFood(foods[0], 2);
    const d = daySummary(isoToday());
    expect(d).toMatchObject({ runKm: 2.5, walkKm: 3, totalKm: 5.5, burnedKcal: 145 + 87 + 102, kcal: 140 });
    const w = weekSummary();
    expect(w).toMatchObject({ totalKm: 5.5, burnedKcal: 334, avgKcal: 140, daysLogged: 1 });
    expect(lifetime()).toMatchObject({ km: 5.5, runKm: 2.5, walkKm: 3, runs: 1, walks: 1, workouts: 1, burnedKcal: 334 });
    expect(history().map((h) => h.title)).toEqual(['Strength workout', 'Walk', 'Run']);
  });
});
