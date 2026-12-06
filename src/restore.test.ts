import { beforeEach, describe, expect, it } from 'vitest';
import { restoreFromCloud, restoreOnce } from './restore';
import { allSets } from './log';
import { foodLog, removeFood, waterLog } from './nutrition';
import { runLog } from './runs';
import { workoutLog } from './workouts';
import { load, save } from './store';

type Row = Record<string, unknown>;

/** A tiny stand-in for Supabase: tables of rows, with the filters this app uses. */
function fakeSb(tables: Record<string, Row[]>, broken: string[] = []) {
  return {
    from: (table: string) => {
      let rows = tables[table] ?? [];
      const b = {
        select: () => b,
        eq: (c: string, v: unknown) => { rows = rows.filter((r) => r[c] === v); return b; },
        in: (c: string, vs: unknown[]) => { rows = rows.filter((r) => vs.includes(r[c])); return b; },
        order: (c: string) => { rows = [...rows].sort((x, y) => String(x[c] ?? '').localeCompare(String(y[c] ?? ''))); return b; },
        range: (a: number, z: number) =>
          Promise.resolve(broken.includes(table) ? { data: null, error: { message: `${table} is not available` } } : { data: rows.slice(a, z + 1), error: null }),
      };
      return b;
    },
  } as never;
}

const U = 'user-1';
const cloud = (): Record<string, Row[]> => ({
  nutrition_logs: [
    { id: 'f1', user_id: U, logged_at: '2026-12-04T09:00:00.000Z', food_name: 'Chapati', protein_g: 12, calories: 560 },
    { id: 'f2', user_id: U, logged_at: '2026-12-04T13:00:00.000Z', food_name: 'Rice', protein_g: 4, calories: 205 },
  ],
  water_intake: [{ id: 'w1', user_id: U, logged_at: '2026-12-04T10:00:00.000Z', amount_ml: 500 }],
  running_sessions: [{ id: 'r1', user_id: U, started_at: '2026-12-03T05:00:00.000Z', duration_s: 1800, distance_m: 5000, estimated_calories: 320, avg_pace_s_per_km: 360 }],
  walking_sessions: [{ id: 'k1', user_id: U, started_at: '2026-12-02T05:00:00.000Z', duration_s: 1200, distance_m: 1500, estimated_calories: 70 }],
  route_points: [
    { run_session_id: 'r1', lat: 1, lng: 36, recorded_at: '2026-12-03T05:00:00.000Z' },
    { run_session_id: 'r1', lat: 1.001, lng: 36.001, recorded_at: '2026-12-03T05:10:00.000Z' },
    { walk_session_id: 'k1', lat: 2, lng: 37, recorded_at: '2026-12-02T05:00:00.000Z' },
  ],
  exercise_library: [{ id: 'L1', slug: 'pushup' }, { id: 'L2', slug: 'squat' }],
  exercise_sessions: [{ id: 'S1', user_id: U, session_date: '2026-12-01', started_at: '2026-12-01T06:00:00.000Z', ended_at: '2026-12-01T06:30:00.000Z', title: 'Strength session' }],
  workout_sets: [
    { id: 'a', session_id: 'S1', user_id: U, exercise_id: 'L1', set_number: 1, reps: 10, weight_kg: null, duration_seconds: null, difficulty: 6, rep_source: 'manual' },
    { id: 'b', session_id: 'S1', user_id: U, exercise_id: 'L2', set_number: 1, reps: 12, weight_kg: 20, duration_seconds: null, difficulty: 8, rep_source: 'voice' },
    { id: 'c', session_id: 'S1', user_id: U, exercise_id: 'L-gone', set_number: 1, reps: 5, weight_kg: null, duration_seconds: null, difficulty: null, rep_source: 'manual' },
  ],
});

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null },
  });
});

describe('restoring saved history onto an empty phone', () => {
  it('brings back food, water, runs with routes, walks, sets and the workout', async () => {
    const { added, problems } = await restoreFromCloud(fakeSb(cloud()), U);
    expect(problems).toEqual([]);
    expect(foodLog().map((f) => [f.name, f.kcal, f.protein])).toEqual([['Chapati', 560, 12], ['Rice', 205, 4]]);
    expect(waterLog().map((w) => w.ml)).toEqual([500]);
    const runs = runLog();
    expect(runs.map((r) => [r.mode, r.distanceM, r.durationS, r.kcal, r.route.length])).toEqual([['run', 5000, 1800, 320, 2], ['walk', 1500, 1200, 70, 1]]);
    expect(runs[1].avgPaceSec).toBeCloseTo(800, 0);
    const sets = allSets();
    expect(sets.map((s) => [s.exerciseId, s.reps, s.weightKg, s.source])).toEqual([['pushup', 10, null, 'manual'], ['squat', 12, 20, 'voice']]);
    expect(sets.every((s) => s.date === '2026-12-01')).toBe(true);
    expect(sets[0].at).toBeLessThan(sets[1].at);
    expect(load<Record<string, string>>('sessionUids', {})['2026-12-01']).toBe('S1');
    expect(workoutLog()).toHaveLength(1);
    expect(workoutLog()[0]).toMatchObject({ date: '2026-12-01', minutes: 30, sets: 2, reps: 22, avgRpe: 7 });
    expect(added).toBe(2 + 1 + 2 + 2 + 1);
    // marked as already uploaded, so they are not sent up again
    expect(load<string[]>('synced', []).sort()).toEqual(['a', 'b', 'f1', 'f2', 'k1', 'r1', 'w1']);
  });

  it('does not duplicate anything when run again or when the phone already has it', async () => {
    const sb = fakeSb(cloud());
    await restoreFromCloud(sb, U);
    const again = await restoreFromCloud(sb, U);
    expect(again.added).toBe(0);
    expect(foodLog()).toHaveLength(2);
    expect(runLog()).toHaveLength(2);
    expect(allSets()).toHaveLength(2);
    expect(workoutLog()).toHaveLength(1);
  });

  it('keeps what is already on the phone', async () => {
    save('food', [{ id: 5, uid: 'f1', date: '2026-12-04', foodId: 'x', name: 'Mine', portions: 1, protein: 1, kcal: 1 }]);
    await restoreFromCloud(fakeSb(cloud()), U);
    expect(foodLog().map((f) => f.name).sort()).toEqual(['Mine', 'Rice']);
  });

  it('does not bring back a food that was removed on the phone', async () => {
    await restoreFromCloud(fakeSb(cloud()), U);
    const chapati = foodLog().find((f) => f.name === 'Chapati')!;
    removeFood(chapati.id);
    expect(load('deletions', [])).toEqual([{ table: 'nutrition_logs', id: 'f1' }]);
    save('food', []);
    await restoreFromCloud(fakeSb(cloud()), U);
    expect(foodLog().map((f) => f.name)).toEqual(['Rice']);
  });

  it('still restores the rest when one table cannot be read, and tries again next time', async () => {
    const sb = fakeSb(cloud(), ['water_intake']);
    const msg = await restoreOnce(sb, U);
    expect(msg).toMatch(/water/);
    expect(foodLog()).toHaveLength(2);
    expect(load('restoredFor', null)).toBeNull();
    expect(await restoreOnce(fakeSb(cloud()), U)).toBeNull();
    expect(waterLog()).toHaveLength(1);
    expect(load('restoredFor', null)).toBe(U);
    expect(await restoreOnce(fakeSb(cloud(), ['nutrition_logs']), U)).toBeNull(); // once per phone and account
  });

  it('does nothing for an account with nothing saved', async () => {
    const r = await restoreFromCloud(fakeSb({}), U);
    expect(r).toEqual({ added: 0, problems: [] });
    expect(runLog()).toEqual([]);
  });
});
