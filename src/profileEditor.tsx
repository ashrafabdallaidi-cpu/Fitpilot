import { useEffect, useState, type ChangeEvent } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { ACTIVITY, GOALS } from './calories';
import { addMeasurement } from './measure';
import {
  getProfile, hasProfileData, HEIGHT_RANGE, inRange, parseNum, saveProfile, WEIGHT_RANGE,
  type Activity, type Experience, type Goal, type Profile, type Sex,
} from './data/profile';

// Everything here is typed in by the user. Nothing is pre-filled and nothing is built into the app.
interface Form {
  name: string; dob: string; sex: Sex | ''; height: string; weight: string; activity: Activity; goal: Goal;
  conditions: string; experience: Experience; runningAbility: string; units: 'metric' | 'imperial';
}

const toForm = (p: Profile): Form => ({
  name: p.name, dob: p.dob, sex: p.sex, height: p.heightCm === null ? '' : String(p.heightCm), weight: p.weightKg === null ? '' : String(p.weightKg),
  activity: p.activity, goal: p.goal, conditions: p.conditions, experience: p.experience, runningAbility: p.runningAbility, units: p.units,
});

const COLUMNS = 'full_name,date_of_birth,gender,height_cm,weight_kg,experience,running_ability,units';
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const numOrNull = (v: unknown): number | null => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const today = () => new Date().toISOString().slice(0, 10);

export function ProfileEditor({ onSaved }: { onSaved: () => void }) {
  const { session } = useAuth();
  const [f, setF] = useState<Form>(() => toForm(getProfile()));
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  // A new phone has nothing saved yet, so fill the form from the signed-in account once
  useEffect(() => {
    const sb = supabase;
    if (!sb || !session || hasProfileData(getProfile())) return;
    sb.from('profiles').select(COLUMNS).eq('id', session.user.id).maybeSingle().then(({ data }) => {
      if (!data || hasProfileData(getProfile())) return;
      saveProfile({
        name: String(data.full_name ?? ''), dob: String(data.date_of_birth ?? ''), sex: oneOf<Sex | ''>(data.gender, ['male', 'female', 'other'], ''),
        heightCm: numOrNull(data.height_cm), weightKg: numOrNull(data.weight_kg),
        experience: oneOf<Experience>(data.experience, ['beginner', 'intermediate', 'advanced'], ''),
        runningAbility: String(data.running_ability ?? ''), units: data.units === 'imperial' ? 'imperial' : 'metric',
      });
      setF(toForm(getProfile()));
      onSaved();
    });
  }, [session]);

  const set = (k: keyof Form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const fail = (m: string) => { setBad(true); setMsg(m); };

  async function save() {
    setBad(false);
    setMsg('');
    const height = parseNum(f.height), weight = parseNum(f.weight);
    if (f.height.trim() && !inRange(height, HEIGHT_RANGE)) return fail(`Height must be between ${HEIGHT_RANGE[0]} and ${HEIGHT_RANGE[1]} cm.`);
    if (f.weight.trim() && !inRange(weight, WEIGHT_RANGE)) return fail(`Weight must be between ${WEIGHT_RANGE[0]} and ${WEIGHT_RANGE[1]} kg.`);
    if (f.dob && (f.dob > today() || f.dob < '1900-01-01')) return fail('Check your date of birth.');

    const before = getProfile().weightKg;
    saveProfile({
      name: f.name.trim(), dob: f.dob, sex: f.sex, heightCm: height, weightKg: weight, activity: f.activity, goal: f.goal,
      conditions: f.conditions.trim(), experience: f.experience, runningAbility: f.runningAbility.trim(), units: f.units,
    });
    if (weight !== null && weight !== before) addMeasurement({ weight }); // keeps the weight trend on Progress up to date
    onSaved();

    const sb = supabase;
    if (!sb || !session) return setMsg('Saved on this phone.');
    setBusy(true);
    // Health notes and activity level stay on the phone; only the basic details are backed up
    const { error } = await sb.from('profiles').update({
      full_name: f.name.trim(), date_of_birth: f.dob || null, gender: f.sex || null, height_cm: height, weight_kg: weight,
      experience: f.experience || null, running_ability: f.runningAbility.trim() || null, units: f.units,
    }).eq('id', session.user.id);
    setBusy(false);
    if (error) fail(`Saved on this phone, but the backup failed: ${error.message}`);
    else setMsg('Saved on this phone and backed up.');
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Your details</h2>
      <p className="dim" style={{ marginTop: 6 }}>You fill these in. They are not built into the app, and they set your calorie limit and calorie estimates.</p>
      <label className="lbl" htmlFor="pe-name">Name</label>
      <input id="pe-name" value={f.name} onChange={set('name')} autoComplete="name" />
      <label className="lbl" htmlFor="pe-dob">Date of birth</label>
      <input id="pe-dob" type="date" max={today()} value={f.dob} onChange={set('dob')} />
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
      <p className="dim" style={{ marginTop: 6 }}>Stays on this phone. It is sent to the coach only if you switch that on there.</p>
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
