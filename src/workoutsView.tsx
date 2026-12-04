import { useState } from 'react';
import { exercises, gearLabel, groupLabel, phaseOf, phases, programmeDay, schedule, type Exercise, type Group } from './data/program';
import { howTo } from './data/instructions';
import { ExerciseDiagram } from './diagram';
import { Bars, Line } from './charts';
import { FIELDS, change, series, type FieldKey } from './measure';
import { recordLines } from './records';
import { setsPerDay } from './report';
import { load, save } from './store';
import { getProfile } from './data/profile';
import { buildExerciseSteps } from './steps';
import { SessionRunner } from './session';
import { tickDone, tickOf, untickDone } from './ticks';
import { requestSync } from './sync';

type Tab = 'library' | 'plan' | 'arms';
const TABS: [Tab, string][] = [['library', 'Muscle library'], ['plan', '12-week plan'], ['arms', 'Arms and upper']];
const LEVEL = ['', 'Beginner', 'Intermediate', 'Advanced'];
const GROUPS = Object.keys(groupLabel) as Group[];
const UPPER: Group[] = ['biceps', 'triceps', 'forearms', 'shoulders', 'neck'];
const ARM_FIELDS: FieldKey[] = ['arm', 'forearm', 'shoulder', 'neck'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function Card({ e, diagrams, onTick, onCoach }: { e: Exercise; diagrams: boolean; onTick: (e: Exercise, on: boolean) => void; onCoach: (e: Exercise) => void }) {
  const h = howTo[e.id];
  const steps = h ? h[0].split(/(?<=[.!?])\s+/) : [];
  const tick = tickOf(e.id);
  return (
    <article className={`xcard ${tick ? 'ticked' : ''}`}>
      <p className="xmeta">{LEVEL[e.level]} · {gearLabel[e.gear]}</p>
      <div className="xhead"><h3>{e.name}</h3><span className="tag">{e.sets}</span></div>
      {diagrams && <ExerciseDiagram id={e.id} />}
      <ol>{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      {h && (
        <div className="xnote">
          <p><b>Common mistakes:</b> {h[1]}</p>
          <p className="safety"><b>Safety:</b> {h[2]}</p>
        </div>
      )}
      <p className="dim">Rest {e.rest} s between sets</p>
      <label className="tick">
        <input type="checkbox" checked={!!tick} disabled={!!tick && !tick.owns} onChange={(ev) => onTick(e, ev.target.checked)} />
        <span>{tick ? (tick.owns ? 'Done today' : 'Done today, in your workout') : 'Mark as done'}</span>
      </label>
      <button className="chip" onClick={() => onCoach(e)}>Coach me through it</button>
    </article>
  );
}

export function WorkoutsView() {
  const [tab, setTab] = useState<Tab>('library');
  const [group, setGroup] = useState<Group>('chest');
  const [diagrams, setDiagrams] = useState(() => load('showDiagrams', true));
  const [armGroup, setArmGroup] = useState<'all' | Group>('all');
  const [field, setField] = useState<FieldKey>('arm');
  const { week } = programmeDay();
  const [coaching, setCoaching] = useState<Exercise | null>(null);
  const [, refresh] = useState(0);
  const upperGroups = armGroup === 'all' ? UPPER : [armGroup];
  const ch = change(field);
  const meta = FIELDS.find((f) => f[0] === field)!;
  const records = recordLines((r) => {
    const ex = exercises.find((x) => x.id === r.exerciseId);
    return !!ex && UPPER.includes(ex.group);
  });

  // Checking an exercise logs it for today, adds it to Progress and uploads it
  const onTick = (e: Exercise, on: boolean) => {
    if (on) tickDone(e, week, getProfile().weightKg);
    else untickDone(e.id);
    requestSync();
    refresh((n) => n + 1);
  };

  if (coaching) {
    return <SessionRunner steps={buildExerciseSteps(coaching, week)} title={coaching.name} week={week} onClose={() => { setCoaching(null); refresh((n) => n + 1); }} />;
  }

  return (
    <>
      <h1>Workouts</h1>
      <p className="dim">Home only. Bodyweight, a loaded backpack, water jugs, a chair and a towel.</p>
      <div className="tabs3" role="tablist">
        {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {tab === 'library' && (
        <>
          <div className="chips">
            {GROUPS.map((g) => <button key={g} className={`chip ${group === g ? 'on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{groupLabel[g]}</button>)}
            <button className={`chip ${diagrams ? 'on' : ''}`} aria-pressed={diagrams} onClick={() => { setDiagrams(!diagrams); save('showDiagrams', !diagrams); }}>Diagrams</button>
          </div>
          {group === 'neck' && (
            <p className="msg err" role="note">Neck safety: only gentle holds and posture work. Never neck bridges or heavy neck loading. Stop and see a clinician for pain, dizziness, tingling or numbness.</p>
          )}
          <div className="xgrid">
            {exercises.filter((e) => e.group === group).map((e) => <Card key={e.id} e={e} diagrams={diagrams} onTick={onTick} onCoach={setCoaching} />)}
          </div>
        </>
      )}

      {tab === 'plan' && (
        <>
          <div className="card"><div className="row"><span>You are in</span><b>Week {week} of 12 · {phaseOf(week).name}</b></div></div>
          {phases.map((p) => (
            <div className="card" key={p.id}>
              <div className="row"><span><b>Phase {p.id}: {p.name}</b><br /><span className="dim">{p.focus}</span></span><b>Weeks {p.weeks}</b></div>
              <p className="dim">{p.id === 1 ? 2 : 3} sets per exercise · movements up to {LEVEL[p.levelCap].toLowerCase()} level</p>
            </div>
          ))}
          <h2>Every week</h2>
          <div className="card">
            {[1, 2, 3, 4, 5, 6, 0].map((i) => (
              <div className="row" key={i}>
                <span>{DAYS[i]}<br /><span className="dim">{schedule[i].groups.map((g) => groupLabel[g]).join(', ') || (schedule[i].run ? 'Running' : 'Rest and stretch')}</span></span>
                <b>{schedule[i].title}</b>
              </div>
            ))}
          </div>
          <p className="dim">Heavier work never lands on the same muscle group two days in a row.</p>
        </>
      )}

      {tab === 'arms' && (
        <>
          <div className="chips">
            <button className={`chip ${armGroup === 'all' ? 'on' : ''}`} aria-pressed={armGroup === 'all'} onClick={() => setArmGroup('all')}>All</button>
            {UPPER.map((g) => <button key={g} className={`chip ${armGroup === g ? 'on' : ''}`} aria-pressed={armGroup === g} onClick={() => setArmGroup(g)}>{groupLabel[g]}</button>)}
          </div>
          <h2>Strength</h2>
          <div className="card">
            <Bars data={setsPerDay(upperGroups)} caption="Sets logged per day, last 14 days" />
            <p className="dim">Sets logged per day, last 14 days. Weight, reps, sets and difficulty are logged when you finish each set in a session.</p>
          </div>
          <h2>Personal records</h2>
          <div className="card">
            {records.map((r) => <div className="row" key={r.key}><span>{r.label}<br /><span className="dim">{r.date}</span></span><b>{r.value}</b></div>)}
            {records.length === 0 && <p className="dim">Your best arm, shoulder, forearm and neck results appear here.</p>}
          </div>
          <h2>Measurements</h2>
          <div className="chips">
            {ARM_FIELDS.map((k) => <button key={k} className={`chip ${field === k ? 'on' : ''}`} aria-pressed={field === k} onClick={() => setField(k)}>{FIELDS.find((f) => f[0] === k)![1]}</button>)}
          </div>
          <div className="card">
            <Line data={series(field).map((p) => ({ label: p.date.slice(5), value: p.value }))} unit={meta[2]} />
            {ch && <p className="dim">{meta[1]}: {ch.first} to {ch.last} {meta[2]} ({ch.delta > 0 ? '+' : ''}{ch.delta}) since {ch.since}.</p>}
            <p className="dim">Add measurements on the Progress tab.</p>
          </div>
        </>
      )}
    </>
  );
}
