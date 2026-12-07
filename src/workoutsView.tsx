import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { exercises, gearLabel, groupLabel, isGym, phaseOf, phases, type Exercise, type Group } from './data/program';
import { searchExercises, type Place } from './exerciseSearch';
import { programmeNow } from './programme';
import { WEEK_ORDER, backToBack, getSchedule } from './planStore';
import { PlanEditor } from './planEditor';
import { useProfileRevision } from './useProfile';
import { howTo } from './data/instructions';
import { ExerciseDiagram } from './diagram';
import { Bars, Line } from './charts';
import { FIELDS, change, series, type FieldKey } from './measure';
import { recordLines } from './records';
import { setsPerDay } from './report';
import { load, save } from './store';
import { buildExerciseSteps, type Step } from './steps';
import { isDoneToday, markDone, undoDone } from './doneTicks';
import { SessionRunner } from './session';

type Tab = 'library' | 'plan' | 'arms';
const TABS: [Tab, string][] = [['library', 'Muscle library'], ['plan', '12-week plan'], ['arms', 'Arms and upper']];
const LEVEL = ['', 'Beginner', 'Intermediate', 'Advanced'];
const GROUPS = Object.keys(groupLabel) as Group[];
const UPPER: Group[] = ['biceps', 'triceps', 'forearms', 'shoulders', 'neck'];
const ARM_FIELDS: FieldKey[] = ['arm', 'forearm', 'shoulder', 'neck'];
const PLACES: [Place, string][] = [['all', 'All'], ['home', 'Home'], ['gym', 'Gym']];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function Card({ e, diagrams, week, onCoach, showGroup }: { e: Exercise; diagrams: boolean; week: number; onCoach: (e: Exercise) => void; showGroup?: boolean }) {
  const h = howTo[e.id];
  const steps = h ? h[0].split(/(?<=[.!?])\s+/) : [];
  const [done, setDone] = useState(() => isDoneToday(e.id));
  const [note, setNote] = useState('');
  // Ticking counts the exercise in today's stats. It can be taken back until it has been uploaded.
  const toggle = () => {
    if (!done) {
      markDone(e, week);
      setDone(true);
      setNote('Counted in today’s stats.');
    } else if (undoDone(e.id)) {
      setDone(false);
      setNote('');
    } else {
      setNote('Already saved to your account, so it stays.');
    }
  };
  return (
    <article className="xcard">
      <p className="xmeta">{LEVEL[e.level]} · {gearLabel[e.gear]}{showGroup ? ` · ${groupLabel[e.group]}` : ''}</p>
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
        <input type="checkbox" checked={done} onChange={toggle} />
        <span>{done ? 'Done today' : 'Mark as done'}</span>
      </label>
      {note && <p className="dim" role="status">{note}</p>}
      <button className="chip" onClick={() => onCoach(e)}>Coach me through it</button>
    </article>
  );
}

export function WorkoutsView() {
  const [tab, setTab] = useState<Tab>('library');
  const [group, setGroup] = useState<Group>('chest');
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState<Place>('all');
  const [diagrams, setDiagrams] = useState(() => load('showDiagrams', true));
  const [armGroup, setArmGroup] = useState<'all' | Group>('all');
  const [field, setField] = useState<FieldKey>('arm');
  const { week } = programmeNow();
  const [editingPlan, setEditingPlan] = useState(false);
  const [planMsg, setPlanMsg] = useState('');
  useProfileRevision(); // a plan loaded from the account shows up
  const schedule = getSchedule();
  const [coaching, setCoaching] = useState<{ title: string; steps: Step[] } | null>(null);
  const upperGroups = armGroup === 'all' ? UPPER : [armGroup];
  const ch = change(field);
  const meta = FIELDS.find((f) => f[0] === field)!;
  const records = recordLines((r) => {
    const ex = exercises.find((x) => x.id === r.exerciseId);
    return !!ex && UPPER.includes(ex.group);
  });

  const searching = query.trim().length > 0;
  const shown = searching ? searchExercises(query, place) : exercises.filter((e) => e.group === group && (place === 'all' || (place === 'gym') === isGym(e)));
  const coach = (x: Exercise) => setCoaching({ title: x.name, steps: buildExerciseSteps(x, week) });

  if (coaching) return <SessionRunner title={coaching.title} steps={coaching.steps} onClose={() => setCoaching(null)} />;

  return (
    <>
      <h1>Workouts</h1>
      <p className="dim">At home or the gym. Bodyweight, a loaded backpack, water jugs, a chair and a towel, or dumbbells, a bench, cables and machines.</p>
      <div className="tabs3" role="tablist">
        {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {tab === 'library' && (
        <>
          {!searching && (
            <div className="chips">
              {GROUPS.map((g) => <button key={g} className={`chip ${group === g ? 'on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{groupLabel[g]}</button>)}
            </div>
          )}
          <div className="chips">
            {PLACES.map(([id, label]) => <button key={id} className={`chip ${place === id ? 'on' : ''}`} aria-pressed={place === id} onClick={() => setPlace(id)}>{label}</button>)}
            <button className={`chip ${diagrams ? 'on' : ''}`} aria-pressed={diagrams} onClick={() => { setDiagrams(!diagrams); save('showDiagrams', !diagrams); }}>Diagrams</button>
          </div>
          {!searching && group === 'neck' && (
            <p className="msg err" role="note">Neck safety: only gentle holds and posture work. Never neck bridges or heavy neck loading. Stop and see a clinician for pain, dizziness, tingling or numbness.</p>
          )}
          {searching && <p className="dim" role="status" style={{ marginTop: 12 }}>{shown.length === 0 ? `Nothing matches “${query.trim()}”. Try a muscle (back, legs, abs), equipment (dumbbell, cable) or “gym”.` : `${shown.length} ${shown.length === 1 ? 'exercise' : 'exercises'} for “${query.trim()}”`}</p>}
          {!searching && shown.length === 0 && <p className="dim" style={{ marginTop: 12 }}>No {place} exercises for {groupLabel[group].toLowerCase()} yet. Choose All to see the rest.</p>}
          <div className="xgrid">
            {shown.map((e) => <Card key={e.id} e={e} diagrams={diagrams} week={week} onCoach={coach} showGroup={searching} />)}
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
          <div className="xhead">
            <h2>Every week</h2>
            {!editingPlan && <button className="mini" onClick={() => { setPlanMsg(''); setEditingPlan(true); }}>Edit plan</button>}
          </div>
          {editingPlan ? (
            <PlanEditor onDone={(m) => { setEditingPlan(false); setPlanMsg(m); }} />
          ) : (
            <>
              <div className="card">
                {WEEK_ORDER.map((i) => (
                  <div className="row" key={i}>
                    <span>{DAYS[i]}<br /><span className="dim">{[schedule[i].run ? 'Running' : '', ...schedule[i].groups.map((g) => groupLabel[g])].filter(Boolean).join(', ') || 'Rest and stretch'}</span></span>
                    <b>{schedule[i].title}</b>
                  </div>
                ))}
              </div>
              {planMsg && <p className="msg ok" role="status">{planMsg}</p>}
              <p className="dim">{backToBack(schedule).length === 0 ? 'Heavier work never lands on the same muscle group two days in a row.' : 'Some muscle groups are planned on back-to-back days. Muscles recover best with a day between.'}</p>
            </>
          )}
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

      <div className="sbar-gap" aria-hidden="true" />
      <div className="sbar" role="search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
          value={query} placeholder="Search exercises, muscles, gym" aria-label="Search exercises"
          onChange={(ev) => { setQuery(ev.target.value); if (ev.target.value.trim()) setTab('library'); }}
          onKeyDown={(ev) => { if (ev.key === 'Enter') ev.currentTarget.blur(); }}
        />
        {query && <button className="sclear" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
      </div>
    </>
  );
}
