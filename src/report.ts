import { exercises, type Group } from './data/program';
import { allSets, isoToday } from './log';
import { foodLog, waterLog } from './nutrition';
import { fmtPace, fmtTime, runLog } from './runs';
import { workoutLog } from './workouts';

const groupOf = new Map(exercises.map((e) => [e.id, e.group] as const));
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const daysBack = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return isoToday(d); };

export function setsPerDay(groups: Group[], days = 14) {
  const sets = allSets().filter((s) => groups.includes(groupOf.get(s.exerciseId) as Group));
  return Array.from({ length: days }, (_, k) => {
    const date = daysBack(days - 1 - k);
    return { label: date.slice(8), value: sets.filter((s) => s.date === date).length };
  });
}

export function daySummary(date: string) {
  const sets = allSets().filter((s) => s.date === date);
  const food = foodLog().filter((f) => f.date === date);
  const runs = runLog().filter((r) => r.date === date && r.mode === 'run');
  const walks = runLog().filter((r) => r.date === date && r.mode === 'walk');
  const workouts = workoutLog().filter((w) => w.date === date);
  const runKm = sum(runs.map((r) => r.distanceM)) / 1000;
  const walkKm = sum(walks.map((r) => r.distanceM)) / 1000;
  const runSeconds = sum(runs.map((r) => r.durationS));
  const workoutKcal = sum(workouts.map((w) => w.kcal));
  return {
    runKm: Math.round(runKm * 100) / 100,
    walkKm: Math.round(walkKm * 100) / 100,
    totalKm: Math.round((runKm + walkKm) * 100) / 100,
    runSeconds,
    walkSeconds: sum(walks.map((r) => r.durationS)),
    avgPaceSec: runKm > 0.05 ? runSeconds / runKm : null,
    workouts: workouts.length,
    workoutMinutes: sum(workouts.map((w) => w.minutes)),
    workoutKcal,
    // Only sessions the user confirmed are in the logs, so only those are counted here
    burnedKcal: sum([...runs, ...walks].map((r) => r.kcal)) + workoutKcal,
    sets: sets.length,
    reps: sum(sets.map((s) => s.reps)),
    holdSeconds: sum(sets.map((s) => s.seconds ?? 0)),
    waterMl: sum(waterLog().filter((w) => w.date === date).map((w) => w.ml)),
    protein: Math.round(sum(food.map((f) => f.protein))),
    kcal: Math.round(sum(food.map((f) => f.kcal))),
  };
}

export function weekSummary() {
  const days = Array.from({ length: 7 }, (_, k) => daySummary(daysBack(k)));
  const logged = days.filter((d) => d.kcal > 0); // average only over days where food was logged
  return {
    trainingDays: days.filter((d) => d.sets > 0 || d.runSeconds > 0 || d.walkSeconds > 0).length,
    runKm: Math.round(sum(days.map((d) => d.runKm)) * 100) / 100,
    walkKm: Math.round(sum(days.map((d) => d.walkKm)) * 100) / 100,
    totalKm: Math.round(sum(days.map((d) => d.totalKm)) * 100) / 100,
    burnedKcal: sum(days.map((d) => d.burnedKcal)),
    avgKcal: logged.length ? Math.round(sum(logged.map((d) => d.kcal)) / logged.length) : 0,
    daysLogged: logged.length,
    walkMinutes: Math.round(sum(days.map((d) => d.walkSeconds)) / 60),
    sets: sum(days.map((d) => d.sets)),
    reps: sum(days.map((d) => d.reps)),
    avgWaterMl: Math.round(sum(days.map((d) => d.waterMl)) / 7),
    avgProtein: Math.round(sum(days.map((d) => d.protein)) / 7),
  };
}

export function kmPerDay(days = 14) {
  const runs = runLog().filter((r) => r.mode === 'run');
  return Array.from({ length: days }, (_, k) => {
    const date = daysBack(days - 1 - k);
    return { label: date.slice(8), value: Math.round(sum(runs.filter((r) => r.date === date).map((r) => r.distanceM)) / 10) / 100 };
  });
}

/** Calories eaten per day, for the chart. */
export function kcalPerDay(days = 14) {
  const food = foodLog();
  return Array.from({ length: days }, (_, k) => {
    const date = daysBack(days - 1 - k);
    return { label: date.slice(8), value: Math.round(sum(food.filter((f) => f.date === date).map((f) => f.kcal))) };
  });
}

/** Everything the user has confirmed since they started. */
export function lifetime() {
  const runs = runLog();
  const workouts = workoutLog();
  const km = sum(runs.map((r) => r.distanceM)) / 1000;
  return {
    km: Math.round(km * 100) / 100,
    runKm: Math.round((sum(runs.filter((r) => r.mode === 'run').map((r) => r.distanceM)) / 1000) * 100) / 100,
    walkKm: Math.round((sum(runs.filter((r) => r.mode === 'walk').map((r) => r.distanceM)) / 1000) * 100) / 100,
    runs: runs.filter((r) => r.mode === 'run').length,
    walks: runs.filter((r) => r.mode === 'walk').length,
    workouts: workouts.length,
    minutes: Math.round((sum(runs.map((r) => r.durationS)) / 60) + sum(workouts.map((w) => w.minutes))),
    burnedKcal: sum(runs.map((r) => r.kcal)) + sum(workouts.map((w) => w.kcal)),
  };
}

export interface HistoryItem { key: string; at: number; date: string; title: string; detail: string; kcal: number }

/** Newest confirmed runs, walks and strength workouts first. */
export function history(limit = 10): HistoryItem[] {
  const runs: HistoryItem[] = runLog().map((r) => ({
    key: `r${r.id}`, at: r.startedAt, date: r.date, kcal: r.kcal,
    title: `${r.mode === 'walk' ? 'Walk' : 'Run'}${r.manual ? ' (by hand)' : ''}`,
    detail: `${(r.distanceM / 1000).toFixed(2)} km · ${fmtTime(r.durationS)} · ${fmtPace(r.avgPaceSec)} /km`,
  }));
  const work: HistoryItem[] = workoutLog().map((w) => ({
    key: `w${w.id}`, at: w.startedAt, date: w.date, kcal: w.kcal, title: 'Strength workout',
    detail: `${w.sets} sets · ${w.reps} reps · ${w.minutes} min`,
  }));
  return [...runs, ...work].sort((a, b) => b.at - a.at).slice(0, limit);
}
