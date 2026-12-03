import { beforeEach, describe, expect, it } from 'vitest';
import { formatRecord, personalRecords } from './records';
import { logSet } from './log';
import { saveRun } from './runs';

beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } },
  });
});

describe('personal records', () => {
  it('finds best reps, weight and hold, and flags weight records', () => {
    const base = { exerciseId: 'pushup', seconds: null, difficulty: 7, source: 'manual' as const };
    expect(logSet({ ...base, reps: 8, weightKg: null }).record).toBe(false);
    expect(logSet({ ...base, reps: 6, weightKg: 5 }).record).toBe(true);
    logSet({ exerciseId: 'plank', reps: 0, seconds: 40, weightKg: null, difficulty: 6, source: 'timed' });
    const find = (id: string | null, metric: string) => personalRecords().find((r) => r.exerciseId === id && r.metric === metric);
    expect(find('pushup', 'reps')?.value).toBe(8);
    expect(find('pushup', 'weight_kg')?.value).toBe(5);
    expect(find('plank', 'duration_s')?.value).toBe(40);
  });
  it('finds the longest run and fastest pace, ignoring walks and short runs for pace', () => {
    const t = Date.now();
    saveRun({ mode: 'run', startedAt: t - 3000, durationS: 1200, distanceM: 2500, avgPaceSec: 480, kcal: 0, route: [] });
    saveRun({ mode: 'run', startedAt: t - 2000, durationS: 504, distanceM: 1200, avgPaceSec: 420, kcal: 0, route: [] });
    saveRun({ mode: 'run', startedAt: t - 1000, durationS: 150, distanceM: 500, avgPaceSec: 300, kcal: 0, route: [] });
    saveRun({ mode: 'walk', startedAt: t, durationS: 3600, distanceM: 5000, avgPaceSec: 720, kcal: 0, route: [] });
    const rec = personalRecords();
    expect(rec.find((r) => r.metric === 'distance_m')?.value).toBe(2500);
    expect(rec.find((r) => r.metric === 'pace_s_per_km')?.value).toBe(420);
  });
  it('formats records', () => {
    expect(formatRecord('pace_s_per_km', 420)).toBe('7:00 /km');
    expect(formatRecord('distance_m', 2500)).toBe('2.50 km');
  });
});
