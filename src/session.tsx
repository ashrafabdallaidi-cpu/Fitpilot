import { useEffect, useRef, useState } from 'react';
import { exercises, gearLabel, type Day } from './data/program';
import { howTo } from './data/instructions';
import { buildSteps } from './steps';
import { lastWeight } from './log';
import { getProfile } from './data/profile';
import { strengthKcal } from './calories';
import { clearPending, confirmWorkout, defaultMinutes, pendingWorkout, savePending, summarise, type PendingSet } from './workouts';
import { coachSay, countWord, voicePrefs } from './voice';
import { supabase } from './lib/supabase';
import { useAuth } from './auth';
import { pending, runSync } from './sync';
import { CAMERA_KIND } from './pose';
import { CameraCounter } from './camera';
import { ExerciseDiagram } from './diagram';

type Mode = 'ready' | 'work' | 'log' | 'rest' | 'done' | 'saved';
type Method = 'manual' | 'voice' | 'camera';
type Upload = 'idle' | 'uploading' | 'done' | 'waiting';

/** The coach says the exercise and counts you in before a set starts. This is how long that takes, in seconds. */
const leadSeconds = () => Math.round(6 / voicePrefs().rate);

export function SessionRunner({ day, week, onClose }: { day: Day; week: number; onClose: () => void }) {
  const { session } = useAuth();
  // A workout left unconfirmed (app closed, phone locked) is offered for review instead of being lost
  const [restored] = useState(() => {
    const p = pendingWorkout();
    return p && p.sets.length > 0 ? p : null;
  });
  const [steps] = useState(() => buildSteps(day, week));
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<Mode>(() => (restored ? 'done' : 'ready'));
  const [method, setMethod] = useState<Method>('voice');
  const [reps, setReps] = useState(0);
  const [left, setLeft] = useState(0);
  const [lead, setLead] = useState(0);
  const [weight, setWeight] = useState('');
  const [rpe, setRpe] = useState<number | null>(null);
  // Sets are held here until the user finishes for the day. Nothing counts before that.
  const [pend, setPend] = useState<PendingSet[]>(() => restored?.sets ?? []);
  // Exercises the user ticked as done without logging every set
  const [skipped, setSkipped] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(() => (restored ? String(defaultMinutes(restored.startedAt, restored.sets)) : ''));
  const [result, setResult] = useState<{ kcal: number; minutes: number; sets: number; reps: number; exercises: number; records: string[] } | null>(null);
  const [upload, setUpload] = useState<Upload>('idle');
  const [askDiscard, setAskDiscard] = useState(false);
  const startRef = useRef(restored?.startedAt ?? Date.now());
  const repsRef = useRef(0);
  const leftRef = useRef(0);
  const leadRef = useRef(0);
  const secRef = useRef(0);
  const afterRest = useRef<() => void>(() => undefined);
  const step = steps[i];

  // One entry per exercise, in the order of the plan
  const list = steps.reduce<{ ex: (typeof steps)[number]['ex']; total: number }[]>((acc, s) => {
    const found = acc.find((x) => x.ex.id === s.ex.id);
    if (found) found.total += 1;
    else acc.push({ ex: s.ex, total: 1 });
    return acc;
  }, []);
  const loggedOf = (id: string, sets: PendingSet[]) => sets.filter((s) => s.exerciseId === id).length;
  const totalOf = (id: string) => list.find((x) => x.ex.id === id)?.total ?? 0;
  const finished = (id: string, sets: PendingSet[], skip: string[]) => skip.includes(id) || loggedOf(id, sets) >= totalOf(id);
  /** The next set that still needs doing after step `from`, wrapping round to anything left earlier. -1 when everything is done. */
  const nextStep = (from: number, sets: PendingSet[], skip: string[]) => {
    for (let k = 1; k <= steps.length; k++) {
      const j = (from + k) % steps.length;
      if (!finished(steps[j].ex.id, sets, skip)) return j;
    }
    return -1;
  };

  // Keep the screen on during a workout where the WebView supports it
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { lock?.release().catch(() => undefined); };
  }, []);

  useEffect(() => {
    if (!step) return;
    const earlier = [...pend].reverse().find((s) => s.exerciseId === step.ex.id && s.weightKg !== null);
    setWeight(earlier ? String(earlier.weightKg) : lastWeight(step.ex.id));
  }, [i]);
  useEffect(() => { if (step && method === 'camera' && !CAMERA_KIND[step.ex.id]) setMethod('voice'); }, [i]);

  // Countdown for timed holds, with the coach counting you in first, and for rest between sets
  useEffect(() => {
    if (!step || (mode !== 'work' && mode !== 'rest')) return;
    if (mode === 'work' && step.timed === null) return;
    const id = window.setInterval(() => {
      if (leadRef.current > 0) {
        leadRef.current -= 1;
        setLead(leadRef.current);
        if (leadRef.current === 0) coachSay('Go', 1500);
        return;
      }
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current > 0 && leftRef.current <= 3) coachSay(countWord(leftRef.current), 1500);
      if (leftRef.current <= 0) {
        window.clearInterval(id);
        if (mode === 'rest') afterRest.current();
        else { coachSay('Time'); finish(); }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, i]);

  // Voice counting: the coach counts you in, then counts each rep aloud up to the target
  useEffect(() => {
    if (!step || mode !== 'work' || step.timed !== null || method !== 'voice') return;
    const leadMs = leadRef.current * 1000;
    const tempoMs = voicePrefs().tempo * 1000;
    const t0 = Date.now();
    const id = window.setInterval(() => {
      const t = Date.now() - t0 - leadMs;
      if (t < 0) { setLead(Math.ceil(-t / 1000)); return; }
      setLead(0);
      const n = Math.min(step.hi, Math.floor(t / tempoMs) + 1);
      if (n > repsRef.current) {
        repsRef.current = n;
        setReps(n);
        coachSay(countWord(n), tempoMs + 700); // the next number is coming, so the music stays quiet
      }
      // Give the last number time to be said, then close the set
      if (repsRef.current >= step.hi && t >= (step.hi - 1) * tempoMs + 1500) {
        window.clearInterval(id);
        coachSay('Well done.');
        finish();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [mode, i, method]);

  function start() {
    repsRef.current = 0;
    setReps(0);
    const intro = step.setNo > 1 ? `Set ${step.setNo}. ${step.ex.name}.` : `Let us now do ${step.ex.name}.`;
    if (step.timed !== null) {
      leftRef.current = step.timed;
      setLeft(step.timed);
      leadRef.current = leadSeconds();
      setLead(leadRef.current);
      coachSay(`${intro} Hold for ${step.timed} seconds. Starting in three, two, one.`, 2500);
    } else if (method === 'voice') {
      leadRef.current = leadSeconds();
      setLead(leadRef.current);
      coachSay(`${intro} Starting in three, two, one.`, 2500);
    } else {
      leadRef.current = 0;
      setLead(0);
      coachSay(intro);
    }
    setMode('work');
  }
  function finish() {
    secRef.current = step.timed !== null ? step.timed - Math.max(leftRef.current, 0) : 0;
    setReps(repsRef.current);
    setMode('log');
  }
  function startRest(j: number) {
    const nxt = steps[j];
    leadRef.current = 0;
    leftRef.current = step.ex.rest;
    setLeft(step.ex.rest);
    coachSay(`Rest for ${step.ex.rest} seconds. Next: ${nxt.ex.id === step.ex.id ? `set ${nxt.setNo}` : nxt.ex.name}.`);
    setMode('rest');
  }
  function saveSet() {
    const timed = step.timed !== null;
    const w = Number(weight);
    const entry: PendingSet = {
      exerciseId: step.ex.id, reps: timed ? 0 : reps, seconds: timed ? secRef.current : null,
      weightKg: w > 0 ? w : null, difficulty: rpe, source: timed ? 'timed' : method, at: Date.now(),
    };
    const next = [...pend, entry];
    setPend(next);
    savePending({ startedAt: startRef.current, title: day.title, sets: next }); // survives the app being closed
    setRpe(null);
    const j = nextStep(i, next, skipped);
    if (j === -1) { review(next); coachSay('Workout complete. Well done.'); }
    else startRest(j);
  }

  function review(sets: PendingSet[]) {
    if (sets.length === 0) { onClose(); return; } // nothing was logged, so there is nothing to save
    setMinutes(String(defaultMinutes(startRef.current, sets)));
    setAskDiscard(false);
    setMode('done');
  }

  /** Done / Next workout: this exercise is finished, so move on to the next one that is not. */
  function nextWorkout() {
    const skip = skipped.includes(step.ex.id) ? skipped : [...skipped, step.ex.id];
    setSkipped(skip);
    const j = nextStep(i, pend, skip);
    if (j === -1) review(pend);
    else { setI(j); setMode('ready'); }
  }

  /** The checkbox beside an exercise. Ticking it finishes that exercise; unticking undoes a tick. */
  function toggleExercise(id: string) {
    if (loggedOf(id, pend) >= totalOf(id)) return; // finished by logging its sets
    if (skipped.includes(id)) { setSkipped(skipped.filter((x) => x !== id)); return; }
    const skip = [...skipped, id];
    setSkipped(skip);
    if (mode === 'ready' && id === step.ex.id) {
      const j = nextStep(i, pend, skip);
      if (j === -1) review(pend);
      else setI(j);
    }
  }

  // The rest timer calls this, so it always sees the latest sets and ticks
  useEffect(() => {
    afterRest.current = () => {
      const j = nextStep(i, pend, skipped);
      if (j === -1) review(pend);
      else { setI(j); setMode('ready'); }
    };
  });

  const kg = getProfile().weightKg;
  const mins = Number(minutes.replace(',', '.'));
  const minsOk = mins >= 1 && mins <= 300;
  const sum = summarise(pend);
  const exercisesDone = list.filter((x) => loggedOf(x.ex.id, pend) > 0 || skipped.includes(x.ex.id)).length;

  /** Done for Today: counts the workout, then uploads it to the account straight away. */
  function doneForToday() {
    if (!minsOk || pend.length === 0) return;
    const { workout, records } = confirmWorkout({ startedAt: startRef.current, title: day.title, sets: pend }, mins, kg, exercisesDone);
    clearPending();
    setResult({
      kcal: workout.kcal, minutes: workout.minutes, sets: workout.sets, reps: workout.reps, exercises: exercisesDone,
      records: records.map((id) => exercises.find((e) => e.id === id)?.name ?? id),
    });
    setMode('saved');
    const sb = supabase;
    if (!sb || !session) { setUpload('waiting'); return; }
    setUpload('uploading');
    void runSync(sb, session.user.id).then(() => setUpload(pending() === 0 ? 'done' : 'waiting'));
  }

  function discard() {
    if (!askDiscard) { setAskDiscard(true); return; }
    clearPending();
    onClose();
  }

  if (!step) {
    return (<><h1>Nothing to train today</h1><p className="dim">Today has no strength exercises.</p><button className="btn" onClick={onClose}>Back</button></>);
  }
  const timed = step.timed !== null;
  const h = howTo[step.ex.id];
  const nextIdx = nextStep(i, pend, skipped);
  const next = nextIdx === -1 ? null : steps[nextIdx];
  const title = mode === 'done' ? 'Check your workout' : mode === 'saved' ? 'Workout saved' : mode === 'rest' ? 'Rest' : step.ex.name;
  const skippedSets = list.filter((x) => skipped.includes(x.ex.id)).reduce((n, x) => n + Math.max(0, x.total - loggedOf(x.ex.id, pend)), 0);
  const progress = mode === 'done' || mode === 'saved' ? 1 : Math.min(1, (pend.length + skippedSets) / steps.length);

  const checklist = (
    <ul className="checklist" aria-label="Exercises for today">
      {list.map(({ ex, total }) => {
        const n = loggedOf(ex.id, pend);
        const complete = n >= total;
        const ticked = complete || skipped.includes(ex.id);
        return (
          <li key={ex.id} className={`${ticked ? 'done' : ''} ${ex.id === step.ex.id ? 'now' : ''}`}>
            <label>
              <input type="checkbox" checked={ticked} disabled={complete} onChange={() => toggleExercise(ex.id)} />
              <span>{ex.name}</span>
            </label>
            <small>{n}/{total} sets</small>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <h1>{title}</h1>
      <div className="bar" aria-hidden="true"><i style={{ width: `${progress * 100}%` }} /></div>

      {mode === 'ready' && (
        <>
          <p className="dim">Set {step.setNo} of {step.total} · {step.target}{step.ex.gear !== 'none' ? ` · ${gearLabel[step.ex.gear]}` : ''}</p>
          {h && (
            <div className="card">
              <ExerciseDiagram id={step.ex.id} />
              <p>{h[0]}</p>
              <p className="dim"><b>Avoid:</b> {h[1]}</p>
              <p className="dim"><b>Safety:</b> {h[2]}</p>
            </div>
          )}
          {!timed && (
            <>
              <p className="lbl">Counting</p>
              <div className="chips">
                <button className={`chip ${method === 'voice' ? 'on' : ''}`} aria-pressed={method === 'voice'} onClick={() => setMethod('voice')}>Voice count</button>
                <button className={`chip ${method === 'manual' ? 'on' : ''}`} aria-pressed={method === 'manual'} onClick={() => setMethod('manual')}>Tap to count</button>
                <button className={`chip ${method === 'camera' ? 'on' : ''}`} disabled={!CAMERA_KIND[step.ex.id]} aria-pressed={method === 'camera'} onClick={() => setMethod('camera')}>Camera</button>
              </div>
              {method === 'voice' && <p className="dim" style={{ marginTop: 8 }}>The coach says the exercise, counts you in, then counts each rep up to {step.hi}.</p>}
            </>
          )}
          <button className="btn" onClick={start}>{timed ? `Start ${step.timed} s` : 'Start set'}</button>
          <button className="btn ghost" onClick={nextWorkout}>Done / Next workout</button>
          {checklist}
        </>
      )}

      {mode === 'work' && (
        <>
          {lead > 0 && <p className="dim" style={{ textAlign: 'center', marginTop: 16 }}>Get ready</p>}
          {timed && <p className="big-time">{left}</p>}
          {!timed && method === 'manual' && (
            <button className="big" onClick={() => { repsRef.current += 1; setReps(repsRef.current); }}>{reps}<small>Tap for each rep you complete</small></button>
          )}
          {!timed && method === 'voice' && (
            <>
              <p className="big-time">{reps}</p>
              <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>The coach counts aloud every {voicePrefs().tempo} seconds up to {step.hi}. Tap Done to stop early. Your saved reps are the number counted.</p>
            </>
          )}
          {!timed && method === 'camera' && CAMERA_KIND[step.ex.id] && (
            <>
              <p className="big-time">{reps}</p>
              <CameraCounter kind={CAMERA_KIND[step.ex.id]} onRep={() => { repsRef.current += 1; setReps(repsRef.current); coachSay(countWord(repsRef.current), 4000); }} />
            </>
          )}
          <button className="btn" onClick={finish}>Done</button>
          {!timed && method === 'manual' && (
            <button className="link" onClick={() => { repsRef.current = Math.max(0, repsRef.current - 1); setReps(repsRef.current); }}>Undo last rep</button>
          )}
        </>
      )}

      {mode === 'log' && (
        <div className="card">
          <p className="dim">Confirm what you did.</p>
          {timed ? (
            <div className="row"><span>Held for</span><b>{secRef.current} s</b></div>
          ) : (
            <>
              <label className="lbl" htmlFor="s-reps">Reps completed</label>
              <input id="s-reps" inputMode="numeric" value={reps} onChange={(e) => setReps(Number(e.target.value.replace(/\D/g, '')) || 0)} />
            </>
          )}
          {(step.ex.gear === 'backpack' || step.ex.gear === 'jug') && (
            <>
              <label className="lbl" htmlFor="s-w">Weight used (kg, optional)</label>
              <input id="s-w" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </>
          )}
          <p className="lbl">How hard was it? 1 is easy, 10 is maximum.</p>
          <div className="chips">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button key={n} className={`chip ${rpe === n ? 'on' : ''}`} aria-pressed={rpe === n} onClick={() => setRpe(n)}>{n}</button>
            ))}
          </div>
          <button className="btn" onClick={saveSet}>Save set</button>
        </div>
      )}

      {mode === 'rest' && (
        <>
          <p className="big-time">{left}</p>
          <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>{next ? `Next: ${next.ex.name}, set ${next.setNo} of ${next.total}` : 'That was the last set'}</p>
          <button className="btn" onClick={() => afterRest.current()}>Skip rest</button>
          {checklist}
        </>
      )}

      {mode === 'done' && (
        <div className="card">
          {restored && <p className="dim">This is an unfinished workout from {new Date(restored.startedAt).toLocaleString()}.</p>}
          <p className="dim">Nothing from this workout is counted until you press Done for Today.</p>
          <div className="row"><span>Exercises</span><b>{exercisesDone} of {list.length}</b></div>
          <div className="row"><span>Sets</span><b>{sum.sets}</b></div>
          <div className="row"><span>Reps counted</span><b>{sum.reps}</b></div>
          {sum.holdSeconds > 0 && <div className="row"><span>Hold time</span><b>{sum.holdSeconds} s</b></div>}
          <div className="row"><span>Average difficulty</span><b>{sum.avgRpe ?? 'Not rated'}</b></div>
          <label className="lbl" htmlFor="w-min">Workout time in minutes. Change it if it looks wrong.</label>
          <input id="w-min" inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <div className="row"><span>Calories burnt (estimate)</span><b>{kg === null ? 'Add your weight on Profile' : minsOk ? strengthKcal(kg, mins, sum.avgRpe) : '—'}</b></div>
          {!minsOk && <p className="msg err" role="alert">Enter a time between 1 and 300 minutes.</p>}
          <button className="btn" disabled={!minsOk || pend.length === 0} onClick={doneForToday}>Done for Today</button>
          <button className="link" onClick={discard}>{askDiscard ? 'Tap again to discard. Nothing will be counted.' : 'Discard this workout'}</button>
        </div>
      )}

      {mode === 'saved' && result && (
        <>
          <div className="card">
            <div className="row"><span>Exercises done</span><b>{result.exercises}</b></div>
            <div className="row"><span>Sets saved</span><b>{result.sets}</b></div>
            <div className="row"><span>Reps counted</span><b>{result.reps}</b></div>
            <div className="row"><span>Workout time</span><b>{result.minutes} min</b></div>
            <div className="row"><span>Calories burnt (estimate)</span><b>{kg === null ? '—' : result.kcal}</b></div>
            <div className="row"><span>New personal records</span><b>{result.records.length ? result.records.join(', ') : 'None this time'}</b></div>
            <div className="row">
              <span>Your account</span>
              <b>{upload === 'uploading' ? 'Uploading' : upload === 'done' ? 'Up to date' : 'Waiting to upload'}</b>
            </div>
          </div>
          {upload === 'waiting' && <p className="dim" style={{ marginTop: 8 }}>Your workout is recorded. It uploads to your account as soon as you are online.</p>}
          <button className="btn" onClick={onClose}>Close</button>
        </>
      )}

      {mode !== 'done' && mode !== 'saved' && (
        <button className="link" onClick={() => review(pend)}>Done for Today</button>
      )}
    </>
  );
}
