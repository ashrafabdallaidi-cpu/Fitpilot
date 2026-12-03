// The signed-in account settings used by the web dashboard. They live in Supabase only; the phone app uses profileEditor.tsx instead.
import { useEffect, useState, type ChangeEvent } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';

interface Row {
  full_name: string; date_of_birth: string; gender: string; height_cm: string;
  experience: string; running_ability: string; units: string;
}
const empty: Row = { full_name: '', date_of_birth: '', gender: '', height_cm: '', experience: '', running_ability: '', units: 'metric' };
const COLUMNS = 'full_name,date_of_birth,gender,height_cm,experience,running_ability,units';

export function AccountEditor() {
  const { session } = useAuth();
  const [row, setRow] = useState<Row>(empty);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const sb = supabase;
    if (!sb || !session) return;
    sb.from('profiles').select(COLUMNS).eq('id', session.user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setRow({
        full_name: data.full_name ?? '', date_of_birth: data.date_of_birth ?? '', gender: data.gender ?? '',
        height_cm: data.height_cm == null ? '' : String(data.height_cm), experience: data.experience ?? '',
        running_ability: data.running_ability ?? '', units: data.units ?? 'metric',
      });
    });
  }, [session]);

  const sb = supabase;
  if (!sb || !session) return null;
  const uid = session.user.id;
  const set = (k: keyof Row) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setRow({ ...row, [k]: e.target.value });

  async function save() {
    setMsg('');
    const { error } = await sb!.from('profiles').update({
      full_name: row.full_name.trim(),
      date_of_birth: row.date_of_birth || null,
      gender: row.gender || null,
      height_cm: row.height_cm ? Number(row.height_cm) : null,
      experience: row.experience || null,
      running_ability: row.running_ability.trim() || null,
      units: row.units || 'metric',
    }).eq('id', uid);
    setMsg(error ? error.message : 'Saved');
  }

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Your details</h2>
      <label className="lbl" htmlFor="pe-name">Full name</label>
      <input id="pe-name" value={row.full_name} onChange={set('full_name')} />
      <label className="lbl" htmlFor="pe-dob">Date of birth</label>
      <input id="pe-dob" type="date" value={row.date_of_birth} onChange={set('date_of_birth')} />
      <label className="lbl" htmlFor="pe-gender">Gender</label>
      <select id="pe-gender" value={row.gender} onChange={set('gender')}>
        <option value="">Not set</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
      </select>
      <label className="lbl" htmlFor="pe-height">Height (cm)</label>
      <input id="pe-height" inputMode="decimal" value={row.height_cm} onChange={set('height_cm')} />
      <label className="lbl" htmlFor="pe-exp">Fitness experience</label>
      <select id="pe-exp" value={row.experience} onChange={set('experience')}>
        <option value="">Not set</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
      </select>
      <label className="lbl" htmlFor="pe-run">Running ability</label>
      <input id="pe-run" placeholder="e.g. can jog 2 minutes without stopping" value={row.running_ability} onChange={set('running_ability')} />
      <label className="lbl" htmlFor="pe-units">Units</label>
      <select id="pe-units" value={row.units} onChange={set('units')}>
        <option value="metric">Metric (kg, cm, km)</option><option value="imperial">Imperial (lb, in, mi)</option>
      </select>
      {msg && <p className="msg ok" role="status">{msg}</p>}
      <button className="btn" onClick={save}>Save details</button>
    </div>
  );
}
