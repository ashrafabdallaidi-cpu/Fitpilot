import { useState } from 'react';
import { phases, type Group } from './data/program';
import { isoToday } from './log';
import { FIELDS, addMeasurement, change, series, type FieldKey } from './measure';
import { daySummary, history, kcalPerDay, kmPerDay, lifetime, setsPerDay, weekSummary } from './report';
import { fmtPace, fmtTime } from './runs';
import { dailyLimit } from './calories';
import { recordLines } from './records';
import { Bars, Line } from './charts';

const STRENGTH: { id: string; label: string; groups: Group[] }[] = [
  { id: 'chest', label: 'Chest', groups: ['chest'] },
  { id: 'back', label: 'Back', groups: ['back'] },
  { id: 'arms', label: 'Arms', groups: ['biceps', 'triceps'] },
  { id: 'forearms', label: 'Forearms', groups: ['forearms'] },
  { id: 'shoulders', label: 'Shoulders', groups: ['shoulders'] },
  { id: 'neck', label: 'Neck', groups: ['neck'] },
  { id: 'glutes', label: 'Buttocks', groups: ['glutes'] },
  { id: 'core', label: 'Abdomen and core', groups: ['core'] },
];

export function ProgressView() {
  const [pick, setPick] = useState(STRENGTH[0].id);
  const [field, setField] = useState<FieldKey>('waist');
  const [form, setForm] = useState<Partial<Record<FieldKey, string>>>({});
  const [, setTick] = useState(0);
  const g = STRENGTH.find((s) => s.id === pick) ?? STRENGTH[0];
  const d = daySummary(isoToday());
  const records = recordLines();
  const w = weekSummary();
  const all = lifetime();
  const recent = history(10);
  const limit = dailyLimit();
  const ch = change(field);
  const meta = FIELDS.find((f) => f[0] === field)!;
  const pts = series(field).map((p) => ({ label: p.date.slice(5), value: p.value }));

  function saveMeasure() {
    const vals: Partial<Record<FieldKey, number>> = {};
    for (const [key] of FIELDS) {
      const n = Number(form[key]);
      if (form[key] && n > 0) vals[key] = n;
    }
    if (Object.keys(vals).length === 0) return;
    addMeasurement(vals);
    setForm({});
    setTick((t) => t + 1);
  }

  return (
    <>
      <h1>Progress</h1>
      <h2>Today</h2>
      <div className="card">
        <div className="row"><span>Strength sets</span><b>{d.sets}</b></div>
        <div className="row"><span>Reps counted</span><b>{d.reps}</b></div>
        <div className="row"><span>Hold time</span><b>{d.holdSeconds} s</b></div>
        <div className="row"><span>Water</span><b>{d.waterMl} ml</b></div>
        <div className="row"><span>Protein (estimate)</span><b>{d.protein} g</b></div>
        <div className="row"><span>Workout</span><b>{d.workouts > 0 ? 'Done' : 'Not yet'}</b></div>
        <div className="row"><span>Run distance</span><b>{d.runKm} km</b></div>
        <div className="row"><span>Run time · average pace</span><b>{fmtTime(d.runSeconds)} · {fmtPace(d.avgPaceSec)} /km</b></div>
        <div className="row"><span>Walk distance · time</span><b>{d.walkKm} km · {fmtTime(d.walkSeconds)}</b></div>
        <div className="row"><span>Total distance covered</span><b>{d.totalKm} km</b></div>
        <div className="row"><span>Calories eaten{limit ? ' · limit' : ''}</span><b>{d.kcal}{limit ? ` · ${limit}` : ''} kcal</b></div>
        <div className="row"><span>Calories burned (estimate)</span><b>{d.burnedKcal} kcal</b></div>
        <p className="dim" style={{ marginTop: 8 }}>Only runs, walks and workouts you checked and confirmed are counted.</p>
      </div>

      <h2>Last 7 days</h2>
      <div className="card">
        <div className="row"><span>Training days</span><b>{w.trainingDays} of 7</b></div>
        <div className="row"><span>Sets · reps</span><b>{w.sets} · {w.reps}</b></div>
        <div className="row"><span>Run distance</span><b>{w.runKm} km</b></div>
        <div className="row"><span>Walk distance · time</span><b>{w.walkKm} km · {w.walkMinutes} min</b></div>
        <div className="row"><span>Total distance covered</span><b>{w.totalKm} km</b></div>
        <div className="row"><span>Calories burned (estimate)</span><b>{w.burnedKcal} kcal</b></div>
        <div className="row"><span>Calories eaten per day (days logged)</span><b>{w.avgKcal} kcal</b></div>
        <div className="row"><span>Water per day</span><b>{w.avgWaterMl} ml</b></div>
        <div className="row"><span>Protein per day (estimate)</span><b>{w.avgProtein} g</b></div>
      </div>

      <h2>Calories eaten</h2>
      <div className="card">
        <Bars data={kcalPerDay()} caption="Calories eaten per day, last 14 days" />
        <p className="dim">Calories eaten per day, last 14 days.{limit ? ` Your limit is ${limit} kcal.` : ''}</p>
      </div>

      <h2>All time</h2>
      <div className="card">
        <div className="row"><span>Distance covered</span><b>{all.km} km</b></div>
        <div className="row"><span>Runs · walks · workouts</span><b>{all.runs} · {all.walks} · {all.workouts}</b></div>
        <div className="row"><span>Run · walk distance</span><b>{all.runKm} km · {all.walkKm} km</b></div>
        <div className="row"><span>Active time</span><b>{all.minutes} min</b></div>
        <div className="row"><span>Calories burned (estimate)</span><b>{all.burnedKcal} kcal</b></div>
      </div>

      <h2>Recent sessions</h2>
      <div className="card">
        {recent.map((r) => (
          <div className="row" key={r.key}><span>{r.date.slice(5)} · {r.title}<br /><span className="dim">{r.detail}</span></span><b>{r.kcal} kcal</b></div>
        ))}
        {recent.length === 0 && <p className="dim">Finish a run, walk or workout and confirm it. It shows up here.</p>}
      </div>

      <h2>Personal records</h2>
      <div className="card">
        {records.map((r) => (
          <div className="row" key={r.key}><span>{r.label}<br /><span className="dim">{r.date}</span></span><b>{r.value}</b></div>
        ))}
        {records.length === 0 && <p className="dim">Log a few sets or runs and your best results appear here.</p>}
      </div>

      <h2>Strength</h2>
      <div className="chips">
        {STRENGTH.map((s) => <button key={s.id} className={`chip ${pick === s.id ? 'on' : ''}`} aria-pressed={pick === s.id} onClick={() => setPick(s.id)}>{s.label}</button>)}
      </div>
      <div className="card">
        <Bars data={setsPerDay(g.groups)} caption={`${g.label} sets logged per day, last 14 days`} />
        <p className="dim">{g.label} sets logged per day, last 14 days.</p>
      </div>

      <h2>Running</h2>
      <div className="card">
        <Bars data={kmPerDay()} caption="Run distance in km per day, last 14 days" />
        <p className="dim">Run distance in km per day, last 14 days.</p>
      </div>

      <h2>Measurements</h2>
      <div className="card">
        <p className="dim">Type your own numbers. Weight here also updates your calorie limit.</p>
        <div className="grid2">
          {FIELDS.map(([key, label, unit]) => (
            <div key={key}>
              <label className="lbl" htmlFor={`m-${key}`}>{label} ({unit})</label>
              <input id={`m-${key}`} inputMode="decimal" value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </div>
          ))}
        </div>
        <button className="btn" onClick={saveMeasure}>Save measurements</button>
      </div>
      <div className="chips">
        {FIELDS.map(([key, label]) => <button key={key} className={`chip ${field === key ? 'on' : ''}`} aria-pressed={field === key} onClick={() => setField(key)}>{label}</button>)}
      </div>
      <div className="card">
        <Line data={pts} unit={meta[2]} />
        {ch && <p className="dim">{meta[1]}: {ch.first} to {ch.last} {meta[2]} ({ch.delta > 0 ? '+' : ''}{ch.delta}) since {ch.since}.</p>}
      </div>

      <h2>12-week programme</h2>
      <div className="card">
        {phases.map((p) => (
          <div className="row" key={p.id}>
            <span>{p.name}<br /><span className="dim">{p.focus}</span></span>
            <b>Weeks {p.weeks}</b>
          </div>
        ))}
      </div>
    </>
  );
}
