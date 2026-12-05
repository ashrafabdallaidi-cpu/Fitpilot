import { useState } from 'react';
import { FIELDS, latestValues, parseMeasurements, addMeasurement, type FieldKey } from './measure';
import { syncNow } from './syncNow';

const toForm = (v: Partial<Record<FieldKey, number>>): Partial<Record<FieldKey, string>> =>
  Object.fromEntries(Object.entries(v).map(([k, n]) => [k, String(n)]));

/**
 * Body measurements on the Profile. Until something is entered the boxes are empty; once saved, the numbers are shown
 * in place of the boxes. A small Edit button opens them again, and a big Submit saves.
 */
export function MeasurementsCard() {
  const [saved, setSaved] = useState(latestValues);
  const [editing, setEditing] = useState(() => Object.keys(latestValues()).length === 0);
  const [form, setForm] = useState<Partial<Record<FieldKey, string>>>(() => toForm(latestValues()));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const hasAny = Object.keys(saved).length > 0;

  function submit() {
    const { values, error } = parseMeasurements(form);
    if (error) return setMsg({ ok: false, text: error });
    addMeasurement(values);
    const now = latestValues();
    setSaved(now);
    setForm(toForm(now));
    setEditing(false);
    setMsg({ ok: true, text: 'Your measurements were saved successfully.' });
    window.dispatchEvent(new Event('fp-profile')); // the weight in your details follows
    void syncNow();
  }

  function edit() {
    setForm(toForm(saved));
    setMsg(null);
    setEditing(true);
  }

  return (
    <div className="card">
      <div className="xhead">
        <h2 style={{ margin: 0 }}>Measurements</h2>
        {!editing && <button className="mini" onClick={edit}>Edit</button>}
      </div>

      {editing ? (
        <>
          <p className="dim" style={{ marginTop: 6 }}>Fill in what you know. Blank boxes are left as they are. Weight also updates your calorie limit.</p>
          <div className="grid2">
            {FIELDS.map(([key, label, unit]) => (
              <div key={key}>
                <label className="lbl" htmlFor={`pm-${key}`}>{label} ({unit})</label>
                <input id={`pm-${key}`} inputMode="decimal" value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ marginTop: 6 }}>
          {FIELDS.map(([key, label, unit]) => (
            <div className="row" key={key}>
              <span>{label}</span>
              <b>{saved[key] !== undefined ? `${saved[key]} ${unit}` : 'Not added'}</b>
            </div>
          ))}
        </div>
      )}

      {msg && <p className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.text}</p>}
      {editing && <button className="btn" onClick={submit}>Submit</button>}
      {editing && hasAny && <button className="link" onClick={() => { setEditing(false); setMsg(null); }}>Cancel</button>}
    </div>
  );
}
