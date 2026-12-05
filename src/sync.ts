import type { SupabaseClient } from '@supabase/supabase-js';
import { allSets } from './log';
import { foodLog, waterLog } from './nutrition';
import { runLog } from './runs';
import { workoutLog } from './workouts';
import { measurements } from './measure';
import { exercises } from './data/program';
import { daySummary } from './report';
import { personalRecords } from './records';
import { load, save } from './store';
import { inRange, WEIGHT_RANGE } from './data/profile';

const iso = (ms: number) => new Date(ms).toISOString();

function chunks<T>(list: T[], n: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
}

/** Gives every record a stable id the first time it is synced, so retries update rather than duplicate. */
function withUid<T extends { uid?: string }>(key: string, list: T[]): T[] {
  if (list.every((x) => x.uid)) return list;
  const next = list.map((x) => (x.uid ? x : { ...x, uid: crypto.randomUUID() }));
  save(key, next, true);
  return next;
}

const doneIds = () => new Set(load<string[]>('synced', []));

export function pending(): number {
  const done = doneIds();
  const n = (l: { uid?: string }[]) => l.filter((x) => !x.uid || !done.has(x.uid)).length;
  return n(allSets()) + n(runLog()) + n(foodLog()) + n(waterLog());
}

/** Uploads everything not yet uploaded. Safe to repeat: every row has a fixed id or a natural key. Returns rows uploaded. */
export async function syncAll(sb: SupabaseClient, userId: string): Promise<number> {
  const done = doneIds();
  let pushed = 0;
  const libIds = new Map<string, string>();
  const fresh = <T extends { uid?: string }>(l: T[]) => l.filter((x) => x.uid && !done.has(x.uid));
  const check = (error: { message: string } | null) => { if (error) throw new Error(error.message); };
  const mark = (l: { uid?: string }[]) => {
    l.forEach((x) => done.add(x.uid as string));
    save('synced', [...done]);
    pushed += l.length;
  };

  // Runs and walks, with their routes. Point times are evenly spaced because the phone stores positions only.
  for (const r of fresh(withUid('runs', runLog()))) {
    const isRun = r.mode === 'run';
    const km = r.distanceM / 1000;
    const base = {
      id: r.uid, user_id: userId, started_at: iso(r.startedAt), ended_at: iso(r.startedAt + r.durationS * 1000),
      distance_m: r.distanceM, duration_s: r.durationS, estimated_calories: r.kcal, status: 'completed',
      avg_speed_kmh: r.durationS > 0 ? Math.round((km / (r.durationS / 3600)) * 100) / 100 : null,
    };
    const row = isRun ? { ...base, mode: 'free', moving_s: r.durationS, avg_pace_s_per_km: r.avgPaceSec ? Math.round(r.avgPaceSec) : null } : base;
    check((await sb.from(isRun ? 'running_sessions' : 'walking_sessions').upsert(row)).error);
    if (r.route.length) {
      const col = isRun ? 'run_session_id' : 'walk_session_id';
      check((await sb.from('route_points').delete().eq(col, r.uid)).error);
      const gap = Math.max(1, Math.round((r.durationS * 1000) / r.route.length));
      const pts = r.route.map(([lat, lng], i) => ({ user_id: userId, [col]: r.uid, lat, lng, recorded_at: iso(r.startedAt + i * gap) }));
      for (const c of chunks(pts, 500)) check((await sb.from('route_points').insert(c)).error);
    }
    mark([r]);
  }

  // Strength sets: one session per day, and a personal copy of each exercise used
  const sets = fresh(withUid('sets', allSets()));
  if (sets.length) {
    const slugs = [...new Set(sets.map((s) => s.exerciseId))];
    const have = await sb.from('exercise_library').select('id,slug').in('slug', slugs);
    check(have.error);
    const ids = libIds;
    (have.data ?? []).forEach((x: { id: string; slug: string }) => ids.set(x.slug, x.id));
    const missing = slugs.filter((s) => !ids.has(s));
    if (missing.length) {
      const rows = missing.map((slug) => {
        const e = exercises.find((x) => x.id === slug);
        return { user_id: userId, slug, name: e?.name ?? slug, muscle_group: e?.group ?? 'core', equipment: e?.gear ?? 'none', level: e?.level ?? 1, rest_seconds: e?.rest ?? null };
      });
      const made = await sb.from('exercise_library').insert(rows).select('id,slug');
      check(made.error);
      (made.data ?? []).forEach((x: { id: string; slug: string }) => ids.set(x.slug, x.id));
    }
    const sessionIds = load<Record<string, string>>('sessionUids', {});
    const setNumber = new Map<string, number>();
    for (const date of new Set(sets.map((s) => s.date))) {
      sessionIds[date] ??= crypto.randomUUID();
      const day = allSets().filter((s) => s.date === date).sort((a, b) => a.at - b.at);
      const counts = new Map<string, number>();
      for (const s of day) {
        counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1);
        setNumber.set(s.uid as string, counts.get(s.exerciseId) as number);
      }
      // A workout confirmed with Done for Today also gives the session its title and real length
      const done = workoutLog().filter((w) => w.date === date).sort((a, b) => a.startedAt - b.startedAt);
      const startMs = Math.min(day[0].at, ...done.map((w) => w.startedAt));
      const endMs = Math.max(day[day.length - 1].at, ...done.map((w) => w.startedAt + w.minutes * 60000));
      check((await sb.from('exercise_sessions').upsert({
        id: sessionIds[date], user_id: userId, session_date: date, title: done.length ? done.map((w) => w.title).join(' + ') : 'Strength session',
        started_at: iso(startMs), ended_at: iso(endMs), completed: true,
      })).error);
    }
    save('sessionUids', sessionIds);
    const rows = sets.map((s) => ({
      id: s.uid, session_id: sessionIds[s.date], user_id: userId, exercise_id: ids.get(s.exerciseId), set_number: setNumber.get(s.uid as string),
      reps: s.reps, weight_kg: s.weightKg, duration_seconds: s.seconds, difficulty: s.difficulty, rep_source: s.source,
    }));
    for (const c of chunks(rows, 200)) check((await sb.from('workout_sets').upsert(c)).error);
    mark(sets);
  }

  const food = fresh(withUid('food', foodLog()));
  if (food.length) {
    check((await sb.from('nutrition_logs').upsert(food.map((f) => ({
      id: f.uid, user_id: userId, logged_at: iso(f.id), food_name: f.name, protein_g: f.protein, calories: f.kcal, source: 'estimate',
    })))).error);
    mark(food);
  }

  const water = fresh(withUid('water', waterLog()));
  if (water.length) {
    check((await sb.from('water_intake').upsert(water.map((w) => ({
      id: w.uid, user_id: userId, logged_at: iso(w.at ?? Date.parse(`${w.date}T12:00:00`)), amount_ml: w.ml,
    })))).error);
    mark(water);
  }

  // Personal records are recomputed from your logs each time, so replace the cloud copy
  const records = personalRecords();
  if (records.length) {
    const need = [...new Set(records.map((r) => r.exerciseId).filter((x): x is string => !!x))].filter((s) => !libIds.has(s));
    if (need.length) {
      const q = await sb.from('exercise_library').select('id,slug').in('slug', need);
      check(q.error);
      (q.data ?? []).forEach((x: { id: string; slug: string }) => libIds.set(x.slug, x.id));
    }
    const rows = records
      .filter((r) => !r.exerciseId || libIds.has(r.exerciseId))
      .map((r) => ({ user_id: userId, exercise_id: r.exerciseId ? libIds.get(r.exerciseId) : null, metric: r.metric, value: r.value, achieved_on: r.date }));
    check((await sb.from('personal_records').delete().eq('user_id', userId)).error);
    for (const c of chunks(rows, 200)) check((await sb.from('personal_records').insert(c)).error);
  }

  // One row per day, replaced each time
  const body = measurements();
  if (body.length) {
    check((await sb.from('body_measurements').upsert(body.map((m) => ({
      user_id: userId, measured_on: m.date, weight_kg: m.weight ?? null, chest_cm: m.chest ?? null, waist_cm: m.waist ?? null,
      hip_cm: m.hip ?? null, arm_cm: m.arm ?? null, forearm_cm: m.forearm ?? null, shoulder_cm: m.shoulder ?? null,
      neck_cm: m.neck ?? null, thigh_cm: m.thigh ?? null,
    })), { onConflict: 'user_id,measured_on' })).error);
  }
  // The newest weight you entered under Progress is also your weight on the account profile
  const latest = body.filter((m) => m.weight !== undefined).sort((a, b) => a.date.localeCompare(b.date)).pop()?.weight;
  if (latest !== undefined && inRange(latest, WEIGHT_RANGE) && latest !== load<number | null>('pushedWeight', null)) {
    check((await sb.from('profiles').update({ weight_kg: latest }).eq('id', userId)).error);
    save('pushedWeight', latest, true);
  }
  const days = new Set([...allSets().map((s) => s.date), ...runLog().map((r) => r.date), ...workoutLog().map((w) => w.date), ...waterLog().map((w) => w.date), ...foodLog().map((f) => f.date)]);
  const daily = [...days].map((date) => {
    const d = daySummary(date);
    return {
      user_id: userId, day: date, run_distance_m: Math.round(d.runKm * 1000), run_duration_s: d.runSeconds, walk_duration_s: d.walkSeconds,
      avg_pace_s_per_km: d.avgPaceSec ? Math.round(d.avgPaceSec) : null, sets_completed: d.sets, reps_completed: d.reps,
      estimated_calories: d.burnedKcal, water_ml: d.waterMl, workout_completed: d.sets > 0,
    };
  });
  for (const c of chunks(daily, 200)) check((await sb.from('daily_progress').upsert(c, { onConflict: 'user_id,day' })).error);

  return pushed;
}

let running = false;
let again = false; // something changed while a sync was already running

/** Never throws. Records the time or the error so the Profile screen can show it. */
export async function runSync(sb: SupabaseClient, userId: string): Promise<boolean> {
  if (running) { again = true; return false; }
  running = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Offline. Your data will upload when you are back online.');
    await syncAll(sb, userId);
    save('lastSync', Date.now());
    save('syncError', '');
    return true;
  } catch (e) {
    save('syncError', e instanceof Error ? e.message : 'Sync failed.');
    return false;
  } finally {
    running = false;
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('fp-synced'));
    if (again) { again = false; void runSync(sb, userId); }
  }
}

/** Waits for any upload already running, uploads once more, and says whether everything is now on the account. Never throws. */
export async function syncAndWait(sb: SupabaseClient, userId: string): Promise<boolean> {
  for (let i = 0; i < 40 && running; i++) await new Promise((r) => setTimeout(r, 250));
  return runSync(sb, userId);
}
