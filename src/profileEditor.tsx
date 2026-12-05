import { useState, type ChangeEvent } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ACTIVITY, GOALS } from './calories';
import { addMeasurement } from './measure';
import { pushProfile } from './profileCloud';
import {
  ageOf, dobLabel, getProfile, HEIGHT_RANGE, inRange, parseNum, saveProfile, WEIGHT_RANGE,
  type Activity, type Experience, type Goal, type Profile, type Sex,
} from './data/profile';

// Everything here is typed in by the user and saved to their Supabase account. Nothing is built into the app.
interface Form {
  name: string; dob: string; sex: Sex | ''; height: string; weight: string; activity: Activity; goal: Goal | '';
  conditions: string; experience: Experience; runningAbility: string; units: 'metric' | 'imperial';
}

const toForm = (p: Profile, onboarding: boolean): Form => ({
  name: p.name, dob: p.dob, sex: p.sex, height: p.heightCm === null ? '' : String(p.heightCm), weight: p.weightKg === null ? '' : String(p.weightKg),
  activity: p.activity, goal: onboarding && !p.onboarded ? '' : p.goal, conditions: p.conditions, experience: p.experience,
  runningAbility: p.runningAbility, units: p.units,
});

const today = () => new Date().toISOString().slice(0, 10);

/** The Your details form. With `onboarding` it is the first-time set-up, where every main field is required. */
export function ProfileEditor({ onSaved, onboarding = false }: { onSaved: () => void; onboarding?: boolean }) {
  const { session } = useAuth();
  const [f, setF] = useState<Form>(() => toForm(getProfile(), onboarding));
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const fail = (m: string) => { setBad(true); setMsg(m); };

  async function save() {
    setBad(false);
    setMsg('');
    const height = parseNum(f.height), weight = parseNum(f.weight);
    if (!f.name.trim()) return fail('Enter your name.');
    if (!f.dob) return fail('Enter your date of birth.');
    if (f.dob > today() || f.dob < '1900-01-01') return fail('Check your date of birth.');
    if (!f.sex) return fail('Choose your sex. It is used for the calorie formula.');
    if (!inRange(height, HEIGHT_RANGE)) return fail(`Height must be between ${HEIGHT_RANGE[0]} and ${HEIGHT_RANGE[1]} cm.`);
    if (!inRange(weight, WEIGHT_RANGE)) return fail(`Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.`);
    if (!f.goal) return fail('Choose your fitness goal.');
    const sb = supabase;
    if (!sb || !session) return fail('Sign in to save your profile.');

    const before = getProfile();
    const next: Profile = {
      ...before, name: f.name.trim(), dob: f.dob, sex: f.sex, heightCm: height, weightKg: weight, activity: f.activity, goal: f.goal,
      conditions: f.conditions.trim(), experience: f.experience, runningAbility: f.runningAbility.trim(), units: f.units, onboarded: true,
    };
    setBusy(true);
    const error = await pushProfile(sb, session.user.id, next);
    setBusy(false);
    if (error) return fail(`Could not save your details: ${error}`);
    saveProfile(next);
    if (weight !== before.weightKg) addMeasurement({ weight }); // keeps the weight trend on Progress up to date
    setMsg('Saved.');
    onSaved();
  }

  const age = f.dob ? ageOf({ ...getProfile(), dob: f.dob }) : null;

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>{onboarding ? 'Set up your profile' : 'Your details'}</h2>
      <p className="dim" style={{ marginTop: 6 }}>
        {onboarding
          ? 'Tell FITPILOT about you. It uses these to set your calorie limit and estimate the calories you burn. Only you can see them.'
          : 'These are saved to your account. They set your calorie limit and calorie estimates.'}
      </p>
      <label className="lbl" htmlFor="pe-name">Name</label>
      <input id="pe-name" value={f.name} onChange={set('name')} autoComplete="name" />
      <label className="lbl" htmlFor="pe-dob">Date of birth</label>
      <input id="pe-dob" type="date" max={today()} value={f.dob} onChange={set('dob')} />
      {age !== null && <p className="dim" style={{ marginTop: 6 }}>{dobLabel(f.dob)} · {age} years old. Your age updates by itself on your birthday.</p>}
      <label className="lbl" htmlFor="pe-sex">Sex (used for the calorie formula)</label>
      <select id="pe-sex" value={f.sex} onChange={set('sex')}>
        <option value="">Choose</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
      </select>
      <div className="grid2">
        <div>
          <label className="lbl" htmlFor="pe-height">Height (cm)</label>
          <input id="pe-height" inputMode="decimal" value={f.height} onChange={set('height')} />
        </div>
        <div>
          <label className="lbl" htmlFor="pe-weight">Weight (kg)</label>
          <input id="pe-weight" inputMode="decimal" value={f.weight} onChange={set('weight')} />
        </div>
      </div>
      {!onboarding && <p className="dim" style={{ marginTop: 8 }}>Chest, waist, hip, arm, forearm and neck go in the My measurements card above.</p>}
      <label className="lbl" htmlFor="pe-goal">Fitness goal</label>
      <select id="pe-goal" value={f.goal} onChange={set('goal')}>
        <option value="">Choose your goal</option>
        {(Object.keys(GOALS) as Goal[]).map((g) => <option key={g} value={g}>{GOALS[g]}</option>)}
      </select>
      <label className="lbl" htmlFor="pe-act">How active are you in a normal week?</label>
      <select id="pe-act" value={f.activity} onChange={set('activity')}>
        {(Object.keys(ACTIVITY) as Activity[]).map((a) => <option key={a} value={a}>{ACTIVITY[a].label}</option>)}
      </select>
      <label className="lbl" htmlFor="pe-cond">Health conditions, injuries or allergies (optional)</label>
      <textarea id="pe-cond" maxLength={300} value={f.conditions} onChange={set('conditions')} />
      <p className="dim" style={{ marginTop: 6 }}>Private to your account. It is sent to the coach only if you switch that on there.</p>
      {!onboarding && (
        <>
          <label className="lbl" htmlFor="pe-exp">Fitness experience</label>
          <select id="pe-exp" value={f.experience} onChange={set('experience')}>
            <option value="">Not set</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </select>
          <label className="lbl" htmlFor="pe-run">Running ability</label>
          <input id="pe-run" placeholder="e.g. can jog 2 minutes without stopping" value={f.runningAbility} onChange={set('runningAbility')} />
          <label className="lbl" htmlFor="pe-units">Units</label>
          <select id="pe-units" value={f.units} onChange={set('units')}>
            <option value="metric">Metric (kg, cm, km)</option><option value="imperial">Imperial (lb, in, mi)</option>
          </select>
        </>
      )}
      {msg && <p className={`msg ${bad ? 'err' : 'ok'}`} role={bad ? 'alert' : 'status'}>{msg}</p>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving' : onboarding ? 'Finish set-up' : 'Save details'}</button>
    </div>
  );
}
