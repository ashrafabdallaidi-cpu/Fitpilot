import { useEffect, useState } from 'react';
import { mmss, phaseOf, plan, runIntervals } from './data/program';
import { PROGRAMME_DAYS, programmeNow } from './programme';
import { getSchedule } from './planStore';
import { ageOf, firstName, getProfile, missingFields } from './data/profile';
import { CalorieCard } from './calorieCard';
import { pending } from './sync';
import { syncNow } from './syncNow';
import { load } from './store';
import { shownLogin } from './lib/login';
import { LOGIN_DOMAIN, useAuth } from './auth';
import { useProfileRevision } from './useProfile';
import { buildSteps } from './steps';
import { MeasurementsCard } from './measurementsCard';
import { PermissionsCard } from './permissionsCard';
import { CountingCard } from './countingCard';
import { ProfileEditor } from './profileEditor';
import { SessionRunner } from './session';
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
  const { covered, day, week, trainedToday } = programmeNow();
  const phase = phaseOf(week);
  const today = getSchedule()[new Date().getDay()];
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const items = plan(today, week);
  const r = runIntervals(week);
  useProfileRevision();
  const me = getProfile();
  const first = firstName(me);
  const missing = missingFields(me);
  if (training) return <SessionRunner title={today.title} steps={buildSteps(today, week)} onClose={() => setTraining(false)} />;
  if (running) return <RunTracker week={week} onClose={() => setRunning(false)} />;
  return (
    <>
      <Brand />
      <h1>{first ? `${hello}, ${first}` : hello}</h1>
      <p className="dim">Week {week} of 12 · {phase.name}</p>
      <div className="card hero">
        <Ring value={covered / PROGRAMME_DAYS} label={String(covered)} sub="days covered" />
        <div>
          <p className="dim">Day {day} today{trainedToday ? ' · covered' : ''}</p>
          <h2 style={{ margin: '2px 0 6px' }}>{today.title}</h2>
          <p className="dim">{today.run ? 'Run day' : items.length > 0 ? 'Strength day' : 'Rest day'}</p>
        </div>
      </div>
      <div className="card">
        {today.run && (
          <div className="row">
            <span>Jog / walk × {r.rounds}</span>
            <b>{mmss(r.jog)} / {mmss(r.walk)}</b>
          </div>
        )}
        {!today.run && items.length === 0 && <p className="dim">Easy 20–30 minute walk, then stretch. No strength work today.</p>}
        {items.length > 0 && <button className="btn" onClick={() => setTraining(true)}>Start strength session</button>}
        {today.run && <button className="btn" onClick={() => setRunning(true)}>Start run</button>}
      </div>
      {missing.length > 0 && (
        <div className="card">
          <h2 style={{ margin: 0 }}>Set up your profile</h2>
          <p className="dim" style={{ marginTop: 6 }}>Open the Profile tab and add your {missing.join(', ')}. FITPILOT uses it to set your calorie limit and estimate the calories you burn.</p>
        </div>
      )}
      <NutritionCard />
    </>
  );
}

export function RunScreen() {
  const { week } = programmeNow();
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
  const [note, setNote] = useState('');
  const [leaving, setLeaving] = useState(false);
  useProfileRevision(); // redraws when the details are loaded from the account
  const me = getProfile();
  const age = ageOf(me); // worked out from the date of birth every time, so it rolls over on the birthday
  const summary = [age !== null ? `${age} years` : '', me.heightCm ? `${me.heightCm} cm` : '', me.weightKg ? `${me.weightKg} kg` : '', me.sex].filter(Boolean).join(' · ');

  async function out() {
    setNote('');
    await syncNow();
    const waiting = pending() + (load<boolean>('profileDirty', false) ? 1 : 0);
    if (waiting > 0 && !leaving) {
      setLeaving(true);
      setNote(`${waiting} thing${waiting === 1 ? ' has' : 's have'} not uploaded yet. Connect to the internet and tap Sign out again to retry, or tap again to sign out now. It will upload when you next sign in on this phone.`);
      return;
    }
    await signOut();
  }

  return (
    <>
      <h1>{me.name.trim() || 'Your profile'}</h1>
      <p className="dim">{summary || 'Add your details below.'}</p>
      <div className="card">
        <p className="dim">Signed in as {shownLogin(session?.user.email, LOGIN_DOMAIN)}. Your details and progress are saved to your account.</p>
        {note && <p className="msg err" role="status">{note}</p>}
        <button className="btn" onClick={out}>Sign out</button>
      </div>
      <ProfileEditor onSaved={() => setRev((r) => r + 1)} />
      <MeasurementsCard />
      <CalorieCard />
      <PermissionsCard />
      <CountingCard />
      <SyncCard />
      <CoachCard />
      <h2>Safety</h2>
      <div className="card">
        <p className="dim">Stop and see a clinician if you get neck pain, numbness or tingling. If you’re unsure about any change in your chest or body, a clinician can check it. Don’t assume the cause.</p>
      </div>
    </>
  );
}
