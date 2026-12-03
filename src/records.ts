import { allSets } from './log';
import { runLog, fmtPace } from './runs';
import { exercises } from './data/program';

export type Metric = 'reps' | 'weight_kg' | 'duration_s' | 'distance_m' | 'pace_s_per_km';
export interface PersonalRecord { exerciseId: string | null; metric: Metric; value: number; date: string }

/** Best-ever results from what you logged. A tie keeps the earlier date. Recomputed from your logs, never stored separately. */
export function personalRecords(): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  const consider = (exerciseId: string | null, metric: Metric, value: number, date: string, lowerIsBetter = false) => {
    if (!(value > 0)) return;
    const key = `${exerciseId}|${metric}`;
    const cur = best.get(key);
    if (!cur || (lowerIsBetter ? value < cur.value : value > cur.value)) best.set(key, { exerciseId, metric, value, date });
  };
  for (const s of [...allSets()].sort((a, b) => a.at - b.at)) {
    consider(s.exerciseId, 'reps', s.reps, s.date);
    if (s.weightKg) consider(s.exerciseId, 'weight_kg', s.weightKg, s.date);
    if (s.seconds) consider(s.exerciseId, 'duration_s', s.seconds, s.date);
  }
  for (const r of runLog().filter((x) => x.mode === 'run').sort((a, b) => a.startedAt - b.startedAt)) {
    consider(null, 'distance_m', r.distanceM, r.date);
    if (r.distanceM >= 1000 && r.avgPaceSec) consider(null, 'pace_s_per_km', r.avgPaceSec, r.date, true);
  }
  return [...best.values()];
}

export function formatRecord(metric: Metric, value: number): string {
  if (metric === 'reps') return `${value} reps`;
  if (metric === 'weight_kg') return `${value} kg`;
  if (metric === 'duration_s') return `${value} s hold`;
  if (metric === 'distance_m') return `${(value / 1000).toFixed(2)} km`;
  return `${fmtPace(value)} /km`;
}

const METRIC_NAME: Record<Metric, string> = {
  reps: 'most reps', weight_kg: 'heaviest', duration_s: 'longest hold', distance_m: 'Longest run', pace_s_per_km: 'Fastest run (1 km or more)',
};

export function recordLines(keep: (r: PersonalRecord) => boolean = () => true) {
  return personalRecords()
    .filter(keep)
    .map((r) => {
      const ex = r.exerciseId ? exercises.find((e) => e.id === r.exerciseId) : undefined;
      return {
        key: `${r.exerciseId}|${r.metric}`,
        label: ex ? `${ex.name}: ${METRIC_NAME[r.metric]}` : METRIC_NAME[r.metric],
        value: formatRecord(r.metric, r.value),
        date: r.date,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.label.localeCompare(b.label));
}
