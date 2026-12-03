import { beforeEach, describe, expect, it } from 'vitest';
import { pending, syncAll } from './sync';
import { logSet } from './log';
import { addFood, addWater, foods } from './nutrition';
import { addMeasurement } from './measure';
import { saveRun } from './runs';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

function fakeSupabase() {
  const calls: { table: string; op: string }[] = [];
  const result = (data: unknown = null) => Promise.resolve({ data, error: null });
  const client = {
    from: (table: string) => ({
      select: () => ({ in: () => result([]) }),
      upsert: () => { calls.push({ table, op: 'upsert' }); return result(); },
      insert: (rows: unknown) => {
        calls.push({ table, op: 'insert' });
        const list = (Array.isArray(rows) ? rows : [rows]) as { slug?: string }[];
        return Object.assign(result(), { select: () => result(list.map((r, i) => ({ id: `lib-${i}`, slug: r.slug }))) });
      },
      delete: () => ({ eq: () => result() }),
    }),
  };
  return { sb: client as never, calls };
}

describe('syncAll', () => {
  it('uploads every kind of record once, then nothing new', async () => {
    logSet({ exerciseId: 'pushup', reps: 8, seconds: null, weightKg: null, difficulty: 7, source: 'manual' });
    addFood(foods[0], 1);
    addWater(250);
    addMeasurement({ waist: 72 });
    saveRun({ mode: 'run', startedAt: Date.now() - 1_200_000, durationS: 1200, distanceM: 2500, avgPaceSec: 480, kcal: 138, route: [[-1.29, 36.82], [-1.28, 36.83]] });
    expect(pending()).toBe(4);

    const first = fakeSupabase();
    expect(await syncAll(first.sb, 'user-1')).toBe(4);
    const tables = first.calls.map((c) => c.table);
    for (const t of ['running_sessions', 'route_points', 'exercise_library', 'exercise_sessions', 'workout_sets', 'nutrition_logs', 'water_intake', 'personal_records', 'body_measurements', 'daily_progress']) {
      expect(tables).toContain(t);
    }
    expect(pending()).toBe(0);

    const second = fakeSupabase();
    expect(await syncAll(second.sb, 'user-1')).toBe(0);
    expect(second.calls.map((c) => c.table)).not.toContain('workout_sets');
  });
});
