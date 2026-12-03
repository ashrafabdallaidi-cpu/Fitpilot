import { useEffect, useState } from 'react';
import { AuthProvider, AuthScreen, NewPasswordScreen, useAuth } from './auth';
import { supabase } from './lib/supabase';
import { AccountEditor } from './accountEditor';
import { Bars, Line } from './charts';
import { FIELDS, type FieldKey } from './measure';
import { fmtPace, fmtTime } from './runs';
import { formatRecord, type Metric } from './records';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
type Tab = 'running' | 'workouts' | 'progress' | 'body' | 'account';
const TABS: [Tab, string][] = [['running', 'Running'], ['workouts', 'Workouts'], ['progress', 'Progress'], ['body', 'Body'], ['account', 'Account']];
const COLUMN: Record<FieldKey, string> = {
  weight: 'weight_kg', chest: 'chest_cm', waist: 'waist_cm', hip: 'hip_cm', arm: 'arm_cm',
  forearm: 'forearm_cm', shoulder: 'shoulder_cm', neck: 'neck_cm', thigh: 'thigh_cm',
};
const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);

function DashView({ email }: { email: string }) {
  const { signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('running');
  const [field, setField] = useState<FieldKey>('waist');
  const [err, setErr] = useState('');
  const [d, setD] = useState<{ runs: Row[]; walks: Row[]; sessions: Row[]; sets: Row[]; body: Row[]; daily: Row[]; records: Row[] } | null>(null);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    Promise.all([
      sb.from('running_sessions').select('started_at,distance_m,duration_s,avg_pace_s_per_km').order('started_at', { ascending: false }).limit(30),
      sb.from('walking_sessions').select('started_at,distance_m,duration_s').order('started_at', { ascending: false }).limit(30),
      sb.from('exercise_sessions').select('id,session_date,title').order('session_date', { ascending: false }).limit(30),
      sb.from('workout_sets').select('session_id,reps,duration_seconds,exercise_library(name,muscle_group)').limit(2000),
      sb.from('body_measurements').select('*').order('measured_on'),
      sb.from('daily_progress').select('*').order('day').limit(90),
      sb.from('personal_records').select('metric,value,achieved_on,exercise_library(name)').order('achieved_on', { ascending: false }),
    ]).then((r) => {
      const bad = r.find((x) => x.error);
      if (bad?.error) return setErr(bad.error.message);
      setD({ runs: r[0].data ?? [], walks: r[1].data ?? [], sessions: r[2].data ?? [], sets: r[3].data ?? [], body: r[4].data ?? [], daily: r[5].data ?? [], records: r[6].data ?? [] });
    });
  }, []);

  const recent = (d?.daily ?? []).slice(-14);
  const series = (d?.body ?? []).filter((r) => r[COLUMN[field]] != null).map((r) => ({ label: String(r.measured_on).slice(5), value: Number(r[COLUMN[field]]) }));
  const meta = FIELDS.find((f) => f[0] === field)!;

  return (
    <main className="dash">
      <h1>FITPILOT dashboard</h1>
      <p className="dim">{email}</p>
      <div className="chips">
        {TABS.map(([id, label]) => <button key={id} className={`chip ${tab === id ? 'on' : ''}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {err && <p className="msg err" role="alert">{err}</p>}
      {!d && !err && <p className="dim">Loading…</p>}

      {d && tab === 'running' && (
        <>
          <div className="card">
            <Bars data={recent.map((r) => ({ label: String(r.day).slice(8), value: Math.round(Number(r.run_distance_m) / 10) / 100 }))} caption="Run distance in km per day" />
            <p className="dim">Run distance in km per day, last 14 days with data.</p>
          </div>
          <h2>Runs</h2>
          <div className="card">
            {d.runs.map((r, i) => (
              <div className="row" key={i}><span>{String(r.started_at).slice(0, 10)}</span><b>{(r.distance_m / 1000).toFixed(2)} km · {fmtTime(r.duration_s)} · {fmtPace(r.avg_pace_s_per_km)} /km</b></div>
            ))}
            {d.runs.length === 0 && <p className="dim">No runs uploaded yet.</p>}
          </div>
          <h2>Walks</h2>
          <div className="card">
            {d.walks.map((r, i) => (
              <div className="row" key={i}><span>{String(r.started_at).slice(0, 10)}</span><b>{(r.distance_m / 1000).toFixed(2)} km · {fmtTime(r.duration_s)}</b></div>
            ))}
            {d.walks.length === 0 && <p className="dim">No walks uploaded yet.</p>}
          </div>
        </>
      )}

      {d && tab === 'workouts' && (
        <div className="card">
          {d.sessions.map((s) => {
            const mine = d.sets.filter((x) => x.session_id === s.id);
            return (
              <div className="row" key={s.id}>
                <span>{s.session_date}<br /><span className="dim">{[...new Set(mine.map((x) => x.exercise_library?.name).filter(Boolean))].join(', ')}</span></span>
                <b>{mine.length} sets · {sum(mine, 'reps')} reps</b>
              </div>
            );
          })}
          {d.sessions.length === 0 && <p className="dim">No workouts uploaded yet.</p>}
        </div>
      )}

      {d && tab === 'progress' && (
        <>
          <div className="card">
            <Bars data={recent.map((r) => ({ label: String(r.day).slice(8), value: r.sets_completed }))} caption="Strength sets per day" />
            <p className="dim">Strength sets per day.</p>
          </div>
          <div className="card">
            <Bars data={recent.map((r) => ({ label: String(r.day).slice(8), value: r.water_ml }))} caption="Water in ml per day" />
            <p className="dim">Water in ml per day.</p>
          </div>
          <div className="card">
            <div className="row"><span>Days with a workout</span><b>{d.daily.filter((r) => r.workout_completed).length} of {d.daily.length}</b></div>
            <div className="row"><span>Total run distance</span><b>{(sum(d.daily, 'run_distance_m') / 1000).toFixed(1)} km</b></div>
            <div className="row"><span>Total sets · reps</span><b>{sum(d.daily, 'sets_completed')} · {sum(d.daily, 'reps_completed')}</b></div>
          </div>
        </>
      )}

      {d && tab === 'progress' && (
        <>
          <h2>Personal records</h2>
          <div className="card">
            {d.records.map((r, i) => (
              <div className="row" key={i}>
                <span>{r.exercise_library?.name ?? (r.metric === 'distance_m' ? 'Longest run' : 'Fastest run (1 km or more)')}<br /><span className="dim">{String(r.metric).replace(/_/g, ' ')} · {r.achieved_on}</span></span>
                <b>{formatRecord(r.metric as Metric, Number(r.value))}</b>
              </div>
            ))}
            {d.records.length === 0 && <p className="dim">No records uploaded yet.</p>}
          </div>
        </>
      )}

      {d && tab === 'body' && (
        <>
          <div className="chips">
            {FIELDS.map(([k, label]) => <button key={k} className={`chip ${field === k ? 'on' : ''}`} aria-pressed={field === k} onClick={() => setField(k)}>{label}</button>)}
          </div>
          <div className="card"><Line data={series} unit={meta[2]} /></div>
          <div className="card">
            {series.slice().reverse().map((p, i) => <div className="row" key={i}><span>{p.label}</span><b>{p.value} {meta[2]}</b></div>)}
            {series.length === 0 && <p className="dim">No {meta[1].toLowerCase()} measurements uploaded yet.</p>}
          </div>
        </>
      )}

      {tab === 'account' && (
        <>
          <AccountEditor />
          <button className="btn" onClick={signOut}>Sign out</button>
        </>
      )}
    </main>
  );
}

function Gate() {
  const { session, ready, recovering } = useAuth();
  if (!ready) return null;
  if (recovering) return <NewPasswordScreen />;
  if (!supabase) return <main className="dash"><h1>FITPILOT dashboard</h1><p className="msg err">This site was built without Supabase settings. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and redeploy.</p></main>;
  if (!session) return <AuthScreen allowLocal={false} />;
  return <DashView email={session.user.email ?? ''} />;
}

export default function Dashboard() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
