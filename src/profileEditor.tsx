import { useEffect, useState, type ChangeEvent } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ACTIVITY, GOALS } from './calories';
import { addMeasurement } from './measure';
import { save as saveLocal } from './store';
import {
  getProfile, HEIGHT_RANGE, inRange, parseNum, saveProfile, WEIGHT_RANGE,
  type Activity, type Experience, type Goal, type Profile, type Sex,
} from './data/profile';
import { pushProfile } from './data/profileCloud';
import { DobPicker, validDob } from './dobPicker';
import { useProfileRevision } from './useProfile';

// Everything here is typed in by the user, saved to their Supabase account, and kept on the phone as a copy.
interface Form {
  name: string; dob: string; sex: Sex | ''; height: string; weight: string; activity: Activity; goal: Goal;
  conditions: string; experience: Experience; runningAbility: string; units: 'metric' | 'imperial';
}

const toForm = (p: Profile): Form => ({
  name: p.name, dob: p.dob, sex: p.sex, height: p.heightCm === null ? '' : String(p.heightCm), weight: p.weightKg === null ? '' : String(p.weightKg),
  activity: p.activity, goal: p.goal, conditions: p.conditions, experience: p.experience, runningAbility: p.runningAbility, units: p.units,
});

export function ProfileEditor({ onSaved }: { onSaved: () => void }) {
  const { session } = useAuth();
  const [f, setF] = useState<Form>(() => toForm(getProfile()));
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  // Details loaded from the account when someone signs in replace what the form shows
  const rev = useProfileRevision();
  useEffect(() => { setF(toForm(getProfile())); }, [rev]);

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const fail = (m: string) => { setBad(true); setMsg(m); };

  async function save() {
    setBad(false);
    setMsg('');
    const height = parseNum(f.height), weight = parseNum(f.weight);
    if (f.height.trim() && !inRange(height, HEIGHT_RANGE)) return fail(`Height must be between ${HEIGHT_RANGE[0]} and ${HEIGHT_RANGE[1]} cm.`);
    if (f.weight.trim() && !inRange(weight, WEIGHT_RANGE)) return fail(`Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.`);
    if (f.dob && !validDob(f.dob)) return fail('Check your date of birth.');

    const before = getProfile().weightKg;
    saveProfile({
      name: f.name.trim(), dob: f.dob, sex: f.sex, heightCm: height, weightKg: weight, activity: f.activity, goal: f.goal,
      conditions: f.conditions.trim(), experience: f.experience, runningAbility: f.runningAbility.trim(), units: f.units,
    });
    if (weight !== null && weight !== before) addMeasurement({ weight }); // keeps the weight trend on Progress up to date
    onSaved();

    const sb = supabase;
    if (!sb || !session) return fail('You are not signed in, so this could not be saved to your account.');
    setBusy(true);
    const error = await pushProfile(sb, session.user.id, getProfile());
    setBusy(false);
    if (error) {
      saveLocal('profileDirty', true); // kept, and uploaded the next time the app can reach the account
      fail('Could not reach your account yet. Your changes are kept and will upload automatically.');
    } else {
      saveLocal('profileDirty', false);
      setMsg('Saved to your account.');
    }
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Your details</h2>
      <p className="dim" style={{ marginTop: 6 }}>These are saved to your account. They set your calorie limit and calorie estimates.</p>
      <label className="lbl" htmlFor="pe-name">Name</label>
      <input id="pe-name" value={f.name} onChange={set('name')} autoComplete="name" />
      <p className="lbl">Date of birth</p>
      <DobPicker value={f.dob} onChange={(iso) => setF({ ...f, dob: iso })} />
      <label className="lbl" htmlFor="pe-sex">Sex (used for the calorie formula)</label>
      <select id="pe-sex" value={f.sex} onChange={set('sex')}>
        <option value="">Not set</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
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
      <p className="dim" style={{ marginTop: 8 }}>Chest, waist, hip, arm, forearm and neck go in under Progress, then Measurements.</p>
      <label className="lbl" htmlFor="pe-goal">Goal</label>
      <select id="pe-goal" value={f.goal} onChange={set('goal')}>
        {(Object.keys(GOALS) as Goal[]).map((g) => <option key={g} value={g}>{GOALS[g]}</option>)}
      </select>
      <label className="lbl" htmlFor="pe-act">How active are you in a normal week?</label>
      <select id="pe-act" value={f.activity} onChange={set('activity')}>
        {(Object.keys(ACTIVITY) as Activity[]).map((a) => <option key={a} value={a}>{ACTIVITY[a].label}</option>)}
      </select>
      <label className="lbl" htmlFor="pe-cond">Health conditions, injuries or allergies (optional)</label>
      <textarea id="pe-cond" maxLength={300} value={f.conditions} onChange={set('conditions')} />
      <p className="dim" style={{ marginTop: 6 }}>Saved to your account. It is sent to the coach only if you switch that on there.</p>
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
      {msg && <p className={`msg ${bad ? 'err' : 'ok'}`} role={bad ? 'alert' : 'status'}>{msg}</p>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving' : 'Save details'}</button>
    </div>
  );
}
