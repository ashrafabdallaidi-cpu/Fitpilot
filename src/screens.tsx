import { useEffect, useState } from 'react';
import { exercises, gearLabel, groupLabel, mmss, phaseOf, phases, plan, programmeDay, runIntervals, schedule, type Group } from './data/program';
import { ageOf, firstName, getProfile, missingFields } from './data/profile';
import { CalorieCard } from './calorieCard';
import { EMAIL_DOMAIN, useAuth } from './auth';
import { displayUsername } from './account';
import { pending, runSync } from './sync';
import { supabase } from './lib/supabase';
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
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const me = getProfile();
  const age = ageOf(me);
  const summary = [age !== null ? `${age} years` : '', me.heightCm ? `${me.heightCm} cm` : '', me.weightKg ? `${me.weightKg} kg` : '', me.sex].filter(Boolean).join(' · ');

  // Signing out first uploads what is waiting, so nothing is lost
  async function leave() {
    const sb = supabase;
    if (!sb || !session) return;
    setBusy(true);
    setNote('');
    await runSync(sb, session.user.id);
    setBusy(false);
    if (pending() > 0 && !note) {
      setNote('Some of your data has not uploaded yet. Connect to the internet and tap again to sign out anyway.');
      return;
    }
    await signOut();
  }

  return (
    <>
      <h1>{me.name.trim() || 'Your profile'}</h1>
      <p className="dim">{summary || 'Add your details below.'}</p>
      <div className="card">
        <p className="dim">Signed in as <b>{displayUsername(session?.user.email, EMAIL_DOMAIN)}</b>. Your details and progress are saved to your account.</p>
        {note && <p className="msg err" role="alert">{note}</p>}
        <button className="btn" disabled={busy} onClick={leave}>{busy ? 'Uploading' : 'Sign out'}</button>
      </div>
      <ProfileEditor onSaved={() => setRev((r) => r + 1)} />
      <CalorieCard />
      <SyncCard />
      <CoachCard />
      <h2>Safety</h2>
      <div className="card">
        <p className="dim">Stop and see a clinician if you get neck pain, numbness or tingling. If you’re unsure about any change in your chest or body, a clinician can check it. Don’t assume the cause.</p>
      </div>
    </>
  );
}
