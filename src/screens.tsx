import { useEffect, useState } from 'react';
import { exercises, gearLabel, groupLabel, mmss, phaseOf, phases, plan, programmeDay, runIntervals, schedule, type Group } from './data/program';
import { ageOf, firstName, getProfile, missingFields } from './data/profile';
import { savedAlarm } from './alarms';
import { CalorieCard } from './calorieCard';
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
import { WorkoutsView } from './workoutsView';
import { Brand } from './brand';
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
  const me = getProfile();
  const first = firstName(me);
  const missing = missingFields(me);
  const alarm = savedAlarm();
  if (training) return <SessionRunner day={today} week={week} onClose={() => setTraining(false)} />;
  if (running) return <RunTracker week={week} onClose={() => setRunning(false)} />;
  return (
    <>
      <Brand />
      <h1>{first ? `${hello}, ${first}` : hello}</h1>
      <p className="dim">Week {week} of 12 · {phase.name}</p>
      <div className="card hero">
        <Ring value={day / 84} label={String(day)} sub="of 84 days" />
        <div>
          <p className="dim">Today</p>
          <h2 style={{ margin: '2px 0 6px' }}>{today.title}</h2>
          <p className="dim">{alarm.enabled ? `Wake-up ${alarm.wake} · session ${alarm.session}` : 'Morning alarm is off. You can set one on Profile.'}</p>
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
      {missing.length > 0 && (
        <div className="card">
          <h2 style={{ margin: 0 }}>Set up your profile</h2>
          <p className="dim" style={{ marginTop: 6 }}>Open the Profile tab and add your {missing.join(', ')}. FITPILOT uses only what you enter to set your calorie limit and estimate the calories you burn. Nothing is filled in for you.</p>
        </div>
      )}
      <NutritionCard />
    </>
  );
}

export function RunScreen() {
  const { week } = programmeDay();
  return <RunTracker week={week} />;
}

export function WorkoutsScreen() {
  return <WorkoutsView />;
}

export function ProgressScreen() {
  return <ProgressView />;
}

export function ProfileScreen() {
  const { session, signOut } = useAuth();
  const [, setRev] = useState(0);
  const me = getProfile();
  const age = ageOf(me);
  const summary = [age !== null ? `${age} years` : '', me.heightCm ? `${me.heightCm} cm` : '', me.weightKg ? `${me.weightKg} kg` : '', me.sex].filter(Boolean).join(' · ');
  return (
    <>
      <h1>{me.name.trim() || 'Your profile'}</h1>
      <p className="dim">{summary || 'Fill in your details below. They stay on this phone unless you sign in to back them up.'}</p>
      <div className="card">
        <p className="dim">{session ? session.user.email : 'Local mode. Data stays on this phone.'}</p>
        {supabase && <button className="btn" onClick={signOut}>{session ? 'Sign out' : 'Sign in or create account'}</button>}
      </div>
      <ProfileEditor onSaved={() => setRev((r) => r + 1)} />
      <CalorieCard />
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
