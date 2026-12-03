import { exercises, type Group } from './data/program';
import { allSets, isoToday } from './log';
import { foodLog, waterLog } from './nutrition';
import { runLog } from './runs';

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
  const runKm = sum(runs.map((r) => r.distanceM)) / 1000;
  const runSeconds = sum(runs.map((r) => r.durationS));
  return {
    runKm: Math.round(runKm * 100) / 100,
    runSeconds,
    walkSeconds: sum(walks.map((r) => r.durationS)),
    avgPaceSec: runKm > 0.05 ? runSeconds / runKm : null,
    burnedKcal: sum([...runs, ...walks].map((r) => r.kcal)),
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
  return {
    trainingDays: days.filter((d) => d.sets > 0 || d.runSeconds > 0 || d.walkSeconds > 0).length,
    runKm: Math.round(sum(days.map((d) => d.runKm)) * 100) / 100,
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
