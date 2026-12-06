import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pending, runSync, syncAll } from './sync';
import { load } from './store';
import { logSet } from './log';
import { addFood, addWater, foods } from './nutrition';
import { addMeasurement } from './measure';
import { saveRun } from './runs';

afterEach(() => vi.unstubAllGlobals());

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
  /** An empty cloud: every read, however it is filtered, ordered or paged, finds no rows. */
  const rows = (): Record<string, unknown> => {
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => result([]).then(ok) };
    for (const k of ['in', 'eq', 'order', 'range']) q[k] = () => q;
    return q;
  };
  const client = {
    from: (table: string) => ({
      select: () => rows(),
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

describe('runSync with a bad or missing connection', () => {
  const online = () => vi.stubGlobal('navigator', { onLine: true });
  /** A client that records every request, and whose sign-in is valid or not. */
  const client = (session: unknown, fail?: Error) => {
    const used: string[] = [];
    const boom = () => { used.push('request'); throw fail ?? new Error('unexpected request'); };
    return { used, sb: { auth: { getSession: () => Promise.resolve({ data: { session } }) }, from: boom } as never };
  };

  it('stays quiet while offline: no request, no error, the data waits on the phone', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    addFood(foods[0], 1);
    const c = client({ user: { id: 'u' } });
    expect(await runSync(c.sb, 'user-1')).toBe(false);
    expect(c.used).toEqual([]);
    expect(load('syncError', '')).toBe('');
    expect(load('unreachable', false)).toBe(true);
    expect(pending()).toBe(1);
  });

  it('waits when the saved sign-in has run out and cannot be renewed yet, instead of asking as an anonymous visitor', async () => {
    online();
    addFood(foods[0], 1);
    const c = client(null);
    expect(await runSync(c.sb, 'user-1')).toBe(false);
    expect(c.used).toEqual([]);
    expect(load('syncError', '')).toBe('');
    expect(pending()).toBe(1);
  });

  it('treats a dropped or hung connection as offline, not as an error', async () => {
    online();
    addFood(foods[0], 1);
    const c = client({ user: { id: 'u' } }, new TypeError('Failed to fetch'));
    expect(await runSync(c.sb, 'user-1')).toBe(false);
    expect(load('syncError', '')).toBe('');
    expect(load('unreachable', false)).toBe(true);
    expect(pending()).toBe(1);
  });

  it('still reports a real fault', async () => {
    online();
    addFood(foods[0], 1);
    const c = client({ user: { id: 'u' } }, new Error('permission denied for table nutrition_logs'));
    expect(await runSync(c.sb, 'user-1')).toBe(false);
    expect(load('syncError', '')).toMatch(/permission denied/);
  });

  it('uploads again by itself once the connection is back', async () => {
    online();
    addFood(foods[0], 1);
    const ok = fakeSupabase();
    const withAuth = Object.assign(ok.sb as object, { auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'u' } } } }) } }) as never;
    expect(await runSync(withAuth, 'user-1')).toBe(true);
    expect(pending()).toBe(0);
    expect(load('unreachable', true)).toBe(false);
    expect(load('syncError', 'x')).toBe('');
  });
});
