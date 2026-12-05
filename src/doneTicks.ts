import type { Exercise } from './data/program';
import { getProfile } from './data/profile';
import { allSets, isoToday } from './log';
import { buildExerciseSteps } from './steps';
import { perSide } from './coachScript';
import { load, save } from './store';
import { confirmWorkout, workoutLog, type PendingSet } from './workouts';

// The "Done" checkbox on an exercise in the library. Ticking it counts that exercise as a finished
// workout today: its sets go into the stats like a coached session, and it uploads with everything else.
interface Tick { date: string; exerciseId: string; startedAt: number; setAts: number[] }
const KEY = 'ticks';
const ticks = () => load<Tick[]>(KEY, []);
const todays = (id: string) => ticks().find((t) => t.date === isoToday() && t.exerciseId === id);

export const isDoneToday = (exerciseId: string): boolean => !!todays(exerciseId);

/** Logs the prescribed sets of an exercise. Uses the low end of each rep range, because a tick does not say how many. */
export function markDone(ex: Exercise, week: number): void {
  if (todays(ex.id)) return;
  const steps = buildExerciseSteps(ex, week);
  const sides = perSide(steps[0].target) ? 2 : 1;
  const seconds = steps.reduce((a, s) => a + (s.timed !== null ? s.timed * sides : s.hi * sides * 2.4) + ex.rest, 0);
  const minutes = Math.max(1, Math.round(seconds / 60));
  const startedAt = Date.now() - minutes * 60_000;
  const gap = (minutes * 60_000) / steps.length;
  const sets: PendingSet[] = steps.map((s, k) => ({
    exerciseId: ex.id, reps: s.timed !== null ? 0 : s.lo * sides, seconds: s.timed !== null ? s.timed * sides : null,
    weightKg: null, difficulty: null, source: s.timed !== null ? 'timed' : 'manual', at: Math.round(startedAt + (k + 1) * gap),
  }));
  confirmWorkout({ startedAt, title: ex.name, sets }, minutes, getProfile().weightKg);
  save(KEY, [...ticks(), { date: isoToday(), exerciseId: ex.id, startedAt, setAts: sets.map((s) => s.at) }]);
}

/** Takes a tick back. Only possible until it has been uploaded; after that it is in the cloud and stays. */
export function undoDone(exerciseId: string): boolean {
  const t = todays(exerciseId);
  if (!t) return true;
  const uploaded = new Set(load<string[]>('synced', []));
  const mine = allSets().filter((s) => s.exerciseId === exerciseId && t.setAts.includes(s.at));
  if (mine.some((s) => s.uid && uploaded.has(s.uid))) return false;
  save('sets', allSets().filter((s) => !(s.exerciseId === exerciseId && t.setAts.includes(s.at))));
  save('workouts', workoutLog().filter((w) => w.startedAt !== t.startedAt));
  save(KEY, ticks().filter((x) => x.startedAt !== t.startedAt));
  return true;
}
