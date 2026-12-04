import { load, save } from './store';

export interface SetLog {
  uid?: string;
  exerciseId: string; date: string; at: number; reps: number; seconds: number | null;
  weightKg: number | null; difficulty: number | null; source: 'manual' | 'voice' | 'timed' | 'camera';
}
const KEY = 'sets';

export const isoToday = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Milestone 10 moves this to native SQLite with Supabase sync.
export const allSets = (): SetLog[] => load<SetLog[]>(KEY, []);

export function lastWeight(exerciseId: string): string {
  const prev = allSets().filter((s) => s.exerciseId === exerciseId && s.weightKg !== null).pop();
  return prev ? String(prev.weightKg) : '';
}

/**
 * Saves a set. A personal record needs an earlier set to beat, so the first entry is never flagged.
 * `at` is when the set was really done; it defaults to now.
 */
export function logSet(s: Omit<SetLog, 'date' | 'at'> & { at?: number }): { record: boolean } {
  const list = allSets();
  const before = list.filter((x) => x.exerciseId === s.exerciseId);
  const record =
    before.length > 0 &&
    ((s.reps > 0 && s.reps > Math.max(...before.map((x) => x.reps))) ||
      (s.seconds !== null && s.seconds > Math.max(0, ...before.map((x) => x.seconds ?? 0))) ||
      (s.weightKg !== null && s.weightKg > Math.max(0, ...before.map((x) => x.weightKg ?? 0))));
  const at = s.at ?? Date.now();
  save(KEY, [...list, { ...s, date: isoToday(new Date(at)), at }]);
  return { record };
}
