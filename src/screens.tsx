import { useEffect, useState } from 'react';
import { exercises, gearLabel, groupLabel, mmss, phaseOf, phases, plan, programmeDay, runIntervals, schedule, type Group } from './data/program';
import { ageOn, bmi, bmiGuidance, profile } from './data/profile';
import { load, save } from './store';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ProfileEditor } from './profileEditor';
import { AlarmCard, DeviceCard } from './alarmCard';
import { SessionRunner } from './session';
import { ExerciseRow } from './exerciseRow';
import { NutritionCard } from './nutritionCard';
import { ProgressView } from './progressView';
import { RunTracker } from './runTracker';
import { SyncCard } from './syncCard';
import { CoachCard } from './coachCard';

function Ring({ value, label, sub, size = 132 }: { value: number; label: string; sub: string; size?: number }) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = requestAnimationFrame(() => setV(value));
    return () => cancelAnimationFrame(t);
  }, [value]);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} />
        <circle className="ring-fill" cx={size / 2} cy={size / 2} r={r} strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      <div className="ring-label">
        <strong>{label}</strong>
        <span>{sub}</span>
      </div>
    </div>
  );
}

const Soon = () => <span className="pill">Soon</span>;

export function HomeScreen() {
  const [training, setTraining] = useState(false);
  const [running, setRunning] = useState(false);
  const { day, week } = programmeDay();
  const phase = phaseOf(week);
  const today = schedule[new Date().getDay()];
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const items = plan(today, week);
  const r = runIntervals(week);
  if (training) return <SessionRunner day={today} week={week} onClose={() => setTraining(false)} />;
  if (running) return <RunTracker week={week} onClose={() => setRunning(false)} />;
  return (
    <>
      <h1>{hello}, {profile.firstName}</h1>
      <p className="dim">Week {week} of 12 · {phase.name}</p>
      <div className="card hero">
        <Ring value={day / 84} label={String(day)} sub="of 84 days" />
        <div>
          <p className="dim">Today</p>
          <h2 style={{ margin: '2px 0 6px' }}>{today.title}</h2>
          <p className="dim">Wake-up {profile.wakeUp} · session {profile.trainingWindow.start}</p>
        </div>
      </div>
      <div className="card">
        {today.run && (
          <div className="row">
            <span>Jog / walk × {r.rounds}</span>
            <b>{mmss(r.jog)} / {mmss(r.walk)}</b>
          </div>
        )}
        {items.map(({ group, items: list }) => (
          <div className="row" key={group}>
            <span>{groupLabel[group]}</span>
            <b>{list.map((e) => e.name.replace(/ \(.*\)/, '')).join(', ')}</b>
          </div>
        ))}
        {!today.run && items.length === 0 && <p className="dim">Easy 20–30 minute walk, then stretch. No strength work today.</p>}
        {items.length > 0 && <button className="btn" onClick={() => setTraining(true)}>Start strength session</button>}
        {today.run && <button className="btn" onClick={() => setRunning(true)}>Start run</button>}
      </div>
      <NutritionCard />
    </>
  );
}

export function RunScreen() {
  const { week } = programmeDay();
  return <RunTracker week={week} />;
}

export function WorkoutsScreen() {
  const { week } = programmeDay();
  const [open, setOpen] = useState<Group | null>(null);
  const groups = Object.keys(groupLabel) as Group[];
  return (
    <>
      <h1>Workouts</h1>
      <p className="dim">Home only. Bodyweight plus a loaded backpack, water jugs, a chair and a towel.</p>
      {groups.map((g) => {
        const list = exercises.filter((e) => e.group === g);
        return (
          <div className="card" key={g}>
            <button className="group-btn" aria-expanded={open === g} onClick={() => setOpen(open === g ? null : g)}>
              {groupLabel[g]}
              <span className="dim">{list.length} exercises</span>
            </button>
            {open === g && list.map((e) => <ExerciseRow key={e.id} e={e} />)}
          </div>
        );
      })}
      <p className="dim" style={{ marginTop: 12 }}>Week {week}: {phaseOf(week).focus.toLowerCase()}.</p>
    </>
  );
}

export function ProgressScreen() {
  return <ProgressView />;
}

export function ProfileScreen() {
  const { session, signOut } = useAuth();
  const [w, setW] = useState(() => {
    const v = load<number | null>('weightKg', null);
    return v ? String(v) : '';
  });
  const kg = parseFloat(w);
  const valid = kg >= 30 && kg <= 200;
  useEffect(() => {
    if (!valid) return;
    save('weightKg', kg);
    const sb = supabase;
    if (!sb || !session) return;
    const uid = session.user.id;
    // Supabase queries only run when awaited or .then() is called
    const t = setTimeout(() => {
      sb.from('profiles').update({ weight_kg: kg }).eq('id', uid).then(() => undefined);
    }, 600);
    return () => clearTimeout(t);
  }, [w, valid, kg, session]);
  const b = valid ? bmi(kg, profile.heightCm) : null;
  return (
    <>
      <h1>{profile.name}</h1>
      <p className="dim">{ageOn(profile.dob)} years · {profile.heightCm} cm · {profile.sex}</p>
      <div className="card">
        <p className="dim">{session ? session.user.email : 'Local mode. Data stays on this phone.'}</p>
        {supabase && <button className="btn" onClick={signOut}>{session ? 'Sign out' : 'Sign in or create account'}</button>}
      </div>
      <div className="card">
        <label htmlFor="kg" className="dim">Confirm your weight (kg). You reported {profile.reportedWeightKg[0]}–{profile.reportedWeightKg[1]}.</label>
        <input id="kg" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="e.g. 55" style={{ marginTop: 8 }} />
        {b !== null && (
          <p className="dim" style={{ marginTop: 10 }}>BMI {b.toFixed(1)}. {bmiGuidance(b)}</p>
        )}
      </div>
      <ProfileEditor />
      <SyncCard />
      <CoachCard />
      <AlarmCard />
      <DeviceCard />
      <h2>Safety</h2>
      <div className="card">
        <p className="dim">Stop and see a clinician if you get neck pain, numbness or tingling. If you’re unsure about any change in your chest or body, a clinician can check it. Don’t assume the cause.</p>
      </div>
    </>
  );
}
