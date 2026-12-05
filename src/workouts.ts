import { load, save } from './store';
import { isoToday, logSet, type SetLog } from './log';
import { strengthKcal } from './calories';

/** A finished strength workout. It exists only because the user checked it and confirmed it. */
export interface WorkoutLog {
  id: number; date: string; startedAt: number; title: string;
  minutes: number; sets: number; reps: number; avgRpe: number | null; kcal: number;
  exercises?: number; // how many exercises were ticked off or logged
}

export const workoutLog = () => load<WorkoutLog[]>('workouts', []);

/** A set the user has saved during a session but that is not counted until they confirm the whole workout. */
export type PendingSet = Pick<SetLog, 'exerciseId' | 'reps' | 'seconds' | 'weightKg' | 'difficulty' | 'source'> & { at: number };
export interface PendingWorkout { startedAt: number; title: string; sets: PendingSet[] }

export const pendingWorkout = (): PendingWorkout | null => load<PendingWorkout | null>('pendingWorkout', null);
export const savePending = (w: PendingWorkout) => save('pendingWorkout', w);
export const clearPending = () => save('pendingWorkout', null);

export function summarise(sets: PendingSet[]) {
  const rated = sets.filter((s) => s.difficulty !== null);
  return {
    sets: sets.length,
    reps: sets.reduce((a, s) => a + s.reps, 0),
    holdSeconds: sets.reduce((a, s) => a + (s.seconds ?? 0), 0),
    avgRpe: rated.length ? Math.round((rated.reduce((a, s) => a + (s.difficulty as number), 0) / rated.length) * 10) / 10 : null,
  };
}

/** Whole minutes from the start of the session to the last saved set, between 1 and 120. The user can change it. */
export function defaultMinutes(startedAt: number, sets: PendingSet[]): number {
  const last = sets.length ? sets[sets.length - 1].at : startedAt;
  return Math.min(120, Math.max(1, Math.round((last - startedAt) / 60000)));
}

/**
 * Counts a workout: writes its sets to the log and records the calories. Safe to call twice for the same
 * session, because a workout is stored once per start time. Returns the exercise ids that set a personal record.
 */
export function confirmWorkout(p: PendingWorkout, minutes: number, kg: number | null, exercises?: number): { workout: WorkoutLog; records: string[]; already: boolean } {
  const list = workoutLog();
  const existing = list.find((w) => w.startedAt === p.startedAt);
  if (existing) return { workout: existing, records: [], already: true };
  const records: string[] = [];
  for (const s of p.sets) {
    if (logSet(s).record && !records.includes(s.exerciseId)) records.push(s.exerciseId);
  }
  const sum = summarise(p.sets);
  const workout: WorkoutLog = {
    id: Date.now(), date: isoToday(new Date(p.startedAt)), startedAt: p.startedAt, title: p.title,
    minutes, sets: sum.sets, reps: sum.reps, avgRpe: sum.avgRpe, kcal: strengthKcal(kg, minutes, sum.avgRpe),
    ...(exercises !== undefined ? { exercises } : {}),
  };
  save('workouts', [...list, workout]);
  return { workout, records, already: false };
}
