import { load, save } from './store';
import { isoToday, removeSets } from './log';
import { confirmWorkout, removeWorkouts, type PendingSet } from './workouts';
import { parseTarget, setCap } from './steps';
import type { Exercise } from './data/program';

/** An exercise checked off today. `owns` is true when ticking it created its own workout, so unticking can undo it. */
export interface Tick { startedAts: number[]; ats: number[]; owns: boolean }
type Book = Record<string, Record<string, Tick>>;

const book = () => load<Book>('ticks', {});

export const tickOf = (exerciseId: string, date = isoToday()): Tick | undefined => book()[date]?.[exerciseId];

function put(exerciseId: string, tick: Tick | null, date = isoToday()): void {
  const b = book();
  const day = { ...(b[date] ?? {}) };
  if (tick) day[exerciseId] = tick;
  else delete day[exerciseId];
  b[date] = day;
  const keep = Object.keys(b).sort().slice(-7); // one week is plenty
  save('ticks', Object.fromEntries(keep.map((k) => [k, b[k]])));
}

/** Remembers which sets of a finished workout belong to which exercise, so the library shows them as done today. */
export function registerTicks(sets: PendingSet[], startedAt: number, owns: boolean): void {
  for (const id of new Set(sets.map((s) => s.exerciseId))) {
    const mine = sets.filter((s) => s.exerciseId === id);
    const before = tickOf(id);
    put(id, {
      startedAts: [...(before?.startedAts ?? []), startedAt], ats: [...(before?.ats ?? []), ...mine.map((s) => s.at)],
      owns: (before?.owns ?? true) && owns,
    });
  }
}

/**
 * Checking an exercise off logs its prescribed sets for today (at the low end of the rep range, or the shortest hold)
 * and a short workout with an estimated time, so it appears in Progress and syncs like any other workout.
 */
export function tickDone(e: Exercise, week: number, kg: number | null, now = Date.now()): void {
  const t = parseTarget(e, setCap(week));
  const reps = t.timed !== null ? 0 : t.lo * (t.perSide ? 2 : 1);
  const sets: PendingSet[] = Array.from({ length: t.total }, (_, i) => ({
    exerciseId: e.id, reps, seconds: t.timed !== null ? t.lo : null, weightKg: null, difficulty: null, source: 'manual', at: now + i,
  }));
  const work = t.timed !== null ? t.lo : Math.max(20, reps * 3);
  const minutes = Math.max(1, Math.round((t.total * (work + e.rest)) / 60));
  confirmWorkout({ startedAt: now, title: e.name, sets }, minutes, kg);
  registerTicks(sets, now, true);
}

/** Undoes a check made with the checkbox. Exercises done inside a longer workout stay counted. */
export function untickDone(exerciseId: string): void {
  const t = tickOf(exerciseId);
  if (!t || !t.owns) return;
  removeSets((s) => s.exerciseId === exerciseId && t.ats.includes(s.at));
  removeWorkouts(t.startedAts);
  put(exerciseId, null);
}
