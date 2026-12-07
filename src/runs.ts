import { load, save } from './store';
import { runIntervals } from './data/program';
import { isoToday } from './log';

export interface RunLog {
  uid?: string;
  id: number; date: string; mode: 'run' | 'walk'; startedAt: number; durationS: number;
  distanceM: number; avgPaceSec: number | null; kcal: number; route: [number, number][]; manual?: boolean;
}
export interface Phase { name: string; kind: 'walk' | 'jog'; seconds: number }

export const runLog = () => load<RunLog[]>('runs', []);

const pad = (n: number) => String(n).padStart(2, '0');
export const NO_PACE = '--:--';
export function fmtPace(s: number | null): string {
  if (!s || s <= 0 || s >= 3600) return NO_PACE;
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${pad(t % 60)}`;
}
export function fmtTime(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** Accepts "7:30" and returns seconds per km, or null when it is not a valid pace. */
export function parsePace(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m || Number(m[2]) >= 60) return null;
  const s = Number(m[1]) * 60 + Number(m[2]);
  return s >= 180 && s <= 1200 ? s : null;
}

// Rough estimate: about 1 kcal per kg per km running, half that walking.
export const kcalFor = (mode: 'run' | 'walk', km: number, kg: number) => Math.round(kg * km * (mode === 'walk' ? 0.5 : 1));

/** Warm-up walk, jog and recovery rounds for the programme week, then a cool-down walk. */
export function buildPhases(week: number): Phase[] {
  const { jog, walk, rounds } = runIntervals(week);
  const list: Phase[] = [{ name: 'Warm-up walk', kind: 'walk', seconds: 300 }];
  for (let r = 1; r <= rounds; r++) {
    list.push({ name: 'Jog', kind: 'jog', seconds: jog });
    if (r < rounds) list.push({ name: 'Walk to recover', kind: 'walk', seconds: walk });
  }
  list.push({ name: 'Cool-down walk', kind: 'walk', seconds: 300 });
  return list;
}

export function thin<T>(list: T[], max = 300): T[] {
  if (list.length <= max) return list;
  const step = list.length / max;
  return Array.from({ length: max }, (_, i) => list[Math.floor(i * step)]);
}

/** Saves once per session start time, so polling the finished state twice cannot duplicate a run. */
export function saveRun(r: Omit<RunLog, 'id' | 'date'>): RunLog {
  const list = runLog();
  const existing = list.find((x) => x.startedAt === r.startedAt);
  if (existing) return existing;
  const rec: RunLog = { ...r, id: Date.now(), date: isoToday(new Date(r.startedAt)) };
  save('runs', [...list, rec]);
  return rec;
}

export const RUN_PREFS_VERSION = 2;
/**
 * Saved run settings. Before version 2 guided intervals were on for everyone, so a steady run was interrupted with
 * "jog" and "walk to recover" calls. Phones with older settings get them switched off once; they can turn them back on.
 */
export function migrateRunPrefs<T extends { guided: boolean }>(saved: Partial<T>, version: number, defaults: T): T {
  return { ...defaults, ...saved, ...(version < RUN_PREFS_VERSION ? { guided: false } : {}) };
}
