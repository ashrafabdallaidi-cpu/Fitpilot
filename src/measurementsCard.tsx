import { useState } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { getProfile } from './data/profile';
import { FIELDS, addMeasurement, formFrom, hasBodyMeasurements, latestValues, readMeasureForm, type FieldKey } from './measure';
import { syncAndWait } from './sync';

type Form = Partial<Record<FieldKey, string>>;
type Note = { kind: 'ok' | 'wait' | 'err'; text: string } | null;

const when = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * The user's body measurements, on Profile. Until some are saved it is a form with a big Save button. After saving, the
 * boxes are replaced by the saved numbers, with a very small Edit button to change them.
 */
export function MeasurementsCard({ onSaved }: { onSaved?: (weightChanged: boolean) => void }) {
  const { session } = useAuth();
  const latest = latestValues();
  const [editing, setEditing] = useState(() => !hasBodyMeasurements(latest));
  const [form, setForm] = useState<Form>(() => formFrom(latest, getProfile().weightKg));
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const saved = hasBodyMeasurements(latest);

  async function save() {
    setNote(null);
    const r = readMeasureForm(form, latestValues());
    if (r.error) return setNote({ kind: 'err', text: r.error });
    if (r.unchanged) { setEditing(false); return setNote({ kind: 'wait', text: 'Nothing changed, so there was nothing to save.' }); }
    addMeasurement(r.values);
    const sb = supabase;
    if (!sb || !session) return setNote({ kind: 'err', text: 'Sign in to save your measurements.' });
    setBusy(true);
    const uploaded = await syncAndWait(sb, session.user.id);
    setBusy(false);
    setEditing(false);
    setForm(formFrom(latestValues(), getProfile().weightKg));
    setNote(uploaded
      ? { kind: 'ok', text: 'Your measurements were saved successfully.' }
      : { kind: 'wait', text: 'Your measurements are recorded. They will finish saving to your account when you are back online.' });
    onSaved?.(r.values.weight !== undefined);
  }

  function edit() {
    setNote(null);
    setForm(formFrom(latestValues(), getProfile().weightKg));
    setEditing(true);
  }

  const banner = note && <p className={`msg ${note.kind === 'ok' ? 'ok' : note.kind === 'err' ? 'err' : 'wait'}`} role={note.kind === 'err' ? 'alert' : 'status'}>{note.text}</p>;

  if (!editing) {
    return (
      <div className="card" id="measurements">
        <div className="card-head">
          <h2 style={{ margin: 0 }}>My measurements</h2>
          <button className="mini" onClick={edit} aria-label="Edit my measurements">Edit</button>
        </div>
        {banner}
        {FIELDS.map(([key, label, unit]) => {
          const v = latest[key];
          return (
            <div className="row" key={key}>
              <span>{label}{v && <span className="dim"> · {when(v.date)}</span>}</span>
              <b>{v ? `${v.value} ${unit}` : '—'}</b>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="card" id="measurements">
      <h2 style={{ margin: 0 }}>My measurements</h2>
      <p className="dim" style={{ marginTop: 6 }}>Type your own numbers. They are saved to your account, and your weight also updates your calorie limit. Leave out any you do not know.</p>
      <div className="grid2">
        {FIELDS.map(([key, label, unit]) => (
          <div key={key}>
            <label className="lbl" htmlFor={`m-${key}`}>{label} ({unit})</label>
            <input id={`m-${key}`} inputMode="decimal" value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </div>
        ))}
      </div>
      {banner}
      <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving' : 'Save measurements'}</button>
      {saved && !busy && <button className="mini" style={{ marginTop: 10 }} onClick={() => { setEditing(false); setNote(null); }}>Cancel</button>}
    </div>
  );
}
