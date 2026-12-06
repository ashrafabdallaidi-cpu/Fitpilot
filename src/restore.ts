import type { SupabaseClient } from '@supabase/supabase-js';
import { strengthKcal } from './calories';
import { getProfile } from './data/profile';
import { allSets, isoToday, type SetLog } from './log';
import { foodLog, waterLog, type FoodEntry, type WaterEntry } from './nutrition';
import { runLog, type RunLog } from './runs';
import { load, save } from './store';
import { isNetworkError } from './lib/network';
import { workoutLog, type WorkoutLog } from './workouts';

// Signing in on a phone with no history (a new phone, cleared data, or another account used on it) used to bring back
// only the profile and measurements. This brings back everything that was uploaded: runs and walks with their routes,
// strength sets, the workouts they made up, food and water. Run once per phone and account, by `runSync`.

type Row = Record<string, unknown>;
type Page = (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
const PAGE = 1000; // Supabase returns at most 1000 rows per request

async function fetchAll(page: Page): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < 500 * PAGE; from += PAGE) { // the limit only guards against a server that ignores the range
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const time = (v: unknown): number | null => {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};
const day = (v: unknown): string => (typeof v === 'string' ? v.slice(0, 10) : '');
const uids = (list: { uid?: string }[]) => new Set(list.map((x) => x.uid).filter((x): x is string => !!x));
/** A number not used yet, so two restored rows can never share an id. */
function unused(taken: Set<number>, wanted: number): number {
  let n = wanted;
  while (taken.has(n)) n += 1;
  taken.add(n);
  return n;
}

const SOURCES: SetLog['source'][] = ['manual', 'voice', 'timed', 'camera'];

export interface RestoreResult { added: number; problems: string[] }

/** Runs and walks that are not on the phone yet, each with its route. */
async function sessionsWithRoutes(sb: SupabaseClient, userId: string, table: string, col: string) {
  const rows = await fetchAll((a, b) => sb.from(table).select('*').eq('user_id', userId).order('started_at').range(a, b));
  const have = uids(runLog());
  const fresh = rows.filter((r) => !have.has(String(r.id)));
  const routes = new Map<string, [number, number][]>();
  for (let i = 0; i < fresh.length; i += 10) {
    const ids = fresh.slice(i, i + 10).map((r) => String(r.id));
    const pts = await fetchAll((a, b) => sb.from('route_points').select(`${col},lat,lng,recorded_at`).in(col, ids).order('recorded_at').range(a, b));
    for (const p of pts) {
      const lat = num(p.lat), lng = num(p.lng);
      if (lat === null || lng === null) continue;
      const key = String(p[col]);
      routes.set(key, [...(routes.get(key) ?? []), [lat, lng]]);
    }
  }
  return { fresh, routes };
}

/** Downloads what is missing on this phone and adds it. Never removes anything. Never throws: problems are returned. */
export async function restoreFromCloud(sb: SupabaseClient, userId: string): Promise<RestoreResult> {
  const problems: string[] = [];
  const grab = async <T>(label: string, work: () => Promise<T>): Promise<T | null> => {
    try { return await work(); } catch (e) { problems.push(`${label}: ${e instanceof Error ? e.message : 'failed'}`); return null; }
  };
  const mine = (table: string, order: string) => fetchAll((a, b) => sb.from(table).select('*').eq('user_id', userId).order(order).range(a, b));

  const [food, water, runs, walks, sessions, setRows, library] = await Promise.all([
    grab('food', () => mine('nutrition_logs', 'logged_at')),
    grab('water', () => mine('water_intake', 'logged_at')),
    grab('runs', () => sessionsWithRoutes(sb, userId, 'running_sessions', 'run_session_id')),
    grab('walks', () => sessionsWithRoutes(sb, userId, 'walking_sessions', 'walk_session_id')),
    grab('workouts', () => mine('exercise_sessions', 'session_date')),
    grab('sets', () => mine('workout_sets', 'id')),
    grab('exercises', () => fetchAll((a, b) => sb.from('exercise_library').select('id,slug').order('id').range(a, b))),
  ]);

  // Everything is read before anything is written, and written in one go, so nothing the person did meanwhile is lost
  const synced = new Set(load<string[]>('synced', []));
  let added = 0;

  if (food) {
    const have = uids(foodLog());
    const removed = new Set(load<{ id: string }[]>('deletions', []).map((d) => d.id)); // removed on the phone, not yet removed in Supabase
    const taken = new Set(foodLog().map((f) => f.id));
    const fresh: FoodEntry[] = [];
    for (const r of food) {
      const at = time(r.logged_at);
      if (at === null || have.has(String(r.id)) || removed.has(String(r.id))) continue;
      fresh.push({
        uid: String(r.id), id: unused(taken, at), date: isoToday(new Date(at)), foodId: 'restored',
        name: typeof r.food_name === 'string' && r.food_name ? r.food_name : 'Food', portions: 1,
        protein: num(r.protein_g) ?? 0, kcal: num(r.calories) ?? 0,
      });
    }
    if (fresh.length) { save('food', [...foodLog(), ...fresh]); fresh.forEach((x) => synced.add(x.uid as string)); added += fresh.length; }
  }

  if (water) {
    const have = uids(waterLog());
    const fresh: WaterEntry[] = [];
    for (const r of water) {
      const at = time(r.logged_at), ml = num(r.amount_ml);
      if (at === null || !ml || ml <= 0 || have.has(String(r.id))) continue;
      fresh.push({ uid: String(r.id), at, date: isoToday(new Date(at)), ml });
    }
    if (fresh.length) { save('water', [...waterLog(), ...fresh]); fresh.forEach((x) => synced.add(x.uid as string)); added += fresh.length; }
  }

  const restoredRuns: RunLog[] = [];
  const taken = new Set(runLog().map((r) => r.id));
  for (const [found, mode] of [[runs, 'run'], [walks, 'walk']] as const) {
    if (!found) continue;
    for (const r of found.fresh) {
      const startedAt = time(r.started_at);
      const durationS = num(r.duration_s) ?? 0, distanceM = num(r.distance_m) ?? 0;
      if (startedAt === null) continue;
      restoredRuns.push({
        uid: String(r.id), id: unused(taken, startedAt), date: isoToday(new Date(startedAt)), mode, startedAt, durationS, distanceM,
        avgPaceSec: num(r.avg_pace_s_per_km) ?? (distanceM >= 10 && durationS > 0 ? durationS / (distanceM / 1000) : null),
        kcal: num(r.estimated_calories) ?? 0, route: found.routes.get(String(r.id)) ?? [],
      });
    }
  }
  if (restoredRuns.length) {
    save('runs', [...runLog(), ...restoredRuns]);
    restoredRuns.forEach((x) => synced.add(x.uid as string));
    added += restoredRuns.length;
  }

  if (sessions && setRows && library) {
    const slugOf = new Map(library.map((r) => [String(r.id), String(r.slug)] as const));
    const bySession = new Map<string, Row[]>();
    for (const r of setRows) bySession.set(String(r.session_id), [...(bySession.get(String(r.session_id)) ?? []), r]);
    const haveSets = uids(allSets());
    const haveWorkoutDays = new Set(workoutLog().map((w) => w.date));
    const ids = load<Record<string, string>>('sessionUids', {});
    const takenWork = new Set(workoutLog().map((w) => w.id));
    const newSets: SetLog[] = [];
    const newWorkouts: WorkoutLog[] = [];
    const kg = getProfile().weightKg;

    for (const s of sessions) {
      const date = day(s.session_date);
      const mine = (bySession.get(String(s.id)) ?? []).filter((r) => slugOf.has(String(r.exercise_id)));
      if (!date || mine.length === 0) continue;
      // The cloud keeps no time for each set, so they are spaced out between the session's start and end, in the order they were saved
      mine.sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || (num(a.set_number) ?? 0) - (num(b.set_number) ?? 0));
      const start = time(s.started_at) ?? Date.parse(`${date}T12:00:00`);
      const end = Math.max(start, time(s.ended_at) ?? start);
      const made = mine.map((r, i): SetLog => ({
        uid: String(r.id), exerciseId: slugOf.get(String(r.exercise_id)) as string, date,
        at: mine.length > 1 ? Math.round(start + ((end - start) * i) / (mine.length - 1)) : start,
        reps: num(r.reps) ?? 0, seconds: num(r.duration_seconds), weightKg: num(r.weight_kg), difficulty: num(r.difficulty),
        source: SOURCES.includes(r.rep_source as SetLog['source']) ? (r.rep_source as SetLog['source']) : 'manual',
      }));
      const fresh = made.filter((x) => !haveSets.has(x.uid as string));
      if (fresh.length) { newSets.push(...fresh); ids[date] ??= String(s.id); }
      if (!haveWorkoutDays.has(date)) {
        const rated = made.filter((x) => x.difficulty !== null);
        const avgRpe = rated.length ? Math.round((rated.reduce((a, x) => a + (x.difficulty as number), 0) / rated.length) * 10) / 10 : null;
        const minutes = Math.min(120, Math.max(1, Math.round((end - start) / 60000)));
        newWorkouts.push({
          id: unused(takenWork, start), date, startedAt: start, title: typeof s.title === 'string' && s.title ? s.title : 'Strength session',
          minutes, sets: made.length, reps: made.reduce((a, x) => a + x.reps, 0), avgRpe, kcal: strengthKcal(kg, minutes, avgRpe),
        });
      }
    }
    if (newSets.length) {
      save('sets', [...allSets(), ...newSets]);
      save('sessionUids', ids);
      newSets.forEach((x) => synced.add(x.uid as string));
      added += newSets.length;
    }
    if (newWorkouts.length) { save('workouts', [...workoutLog(), ...newWorkouts]); added += newWorkouts.length; }
  }

  if (added > 0) {
    save('synced', [...synced]);
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('fp-restored'));
  }
  return { added, problems };
}

/** Once per phone and account. Returns a message when part of the history could not be downloaded, so it is tried again next time. */
export async function restoreOnce(sb: SupabaseClient, userId: string): Promise<string | null> {
  if (load<string | null>('restoredFor', null) === userId) return null;
  const { problems } = await restoreFromCloud(sb, userId);
  if (problems.length === 0) { save('restoredFor', userId); return null; }
  if (problems.every((p) => isNetworkError(p))) return null; // no connection: try again next time, without an error message
  return `Could not download all of your saved history yet (${problems.join('; ')}). It will try again.`;
}
