import { useEffect, useRef, useState } from 'react';
import { exercises, gearLabel, type Day } from './data/program';
import { howTo } from './data/instructions';
import { buildSteps, type Step } from './steps';
import { lastWeight } from './log';
import { getProfile } from './data/profile';
import { strengthKcal } from './calories';
import { clearPending, confirmWorkout, defaultMinutes, pendingWorkout, savePending, summarise, type PendingSet } from './workouts';
import { registerTicks } from './ticks';
import { requestSync } from './sync';
import { restLine, word, workTimeline, type CoachEvent } from './coach';
import { say, stopSay } from './voice';
import { CAMERA_KIND } from './pose';
import { CameraCounter } from './camera';
import { ExerciseDiagram } from './diagram';

type Mode = 'ready' | 'work' | 'log' | 'rest' | 'done' | 'saved';
type Method = 'manual' | 'voice' | 'camera';

interface Props {
  day?: Day; // today's plan, or
  steps?: Step[]; // an explicit list of sets (one exercise, or a muscle group picked after a run)
  title?: string;
  week: number;
  onClose: () => void;
}

export function SessionRunner({ day, steps: given, title: givenTitle, week, onClose }: Props) {
  // A workout left unconfirmed (app closed, phone locked) is offered for review instead of being lost
  const [restored] = useState(() => {
    const p = pendingWorkout();
    return p && p.sets.length > 0 ? p : null;
  });
  const [steps] = useState<Step[]>(() => given ?? (day ? buildSteps(day, week) : []));
  const heading = givenTitle ?? day?.title ?? 'Workout';
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<Mode>(() => (restored ? 'done' : 'ready'));
  const [method, setMethod] = useState<Method>('voice'); // the coach counts by default
  const [reps, setReps] = useState(0);
  const [left, setLeft] = useState(0);
  const [cue, setCue] = useState('');
  const [weight, setWeight] = useState('');
  const [rpe, setRpe] = useState<number | null>(null);
  // Sets are held here until the workout is finished. Closing the app does not lose them.
  const [pend, setPend] = useState<PendingSet[]>(() => restored?.sets ?? []);
  const [minutes, setMinutes] = useState(() => (restored ? String(defaultMinutes(restored.startedAt, restored.sets)) : ''));
  const [result, setResult] = useState<{ kcal: number; minutes: number; sets: number; reps: number; records: string[] } | null>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const startRef = useRef(restored?.startedAt ?? Date.now());
  const repsRef = useRef(0);
  const leftRef = useRef(0);
  const secRef = useRef(0);
  const autoRef = useRef(false); // start the next set by itself after a rest
  const step = steps[i];

  // Keep the screen on during a workout where the WebView supports it
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { lock?.release().catch(() => undefined); };
  }, []);
  useEffect(() => () => stopSay(), []);

  useEffect(() => {
    if (!step) return;
    const earlier = [...pend].reverse().find((s) => s.exerciseId === step.ex.id && s.weightKg !== null);
    setWeight(earlier ? String(earlier.weightKg) : lastWeight(step.ex.id));
  }, [i]);
  useEffect(() => { if (step && method === 'camera' && !CAMERA_KIND[step.ex.id]) setMethod('manual'); }, [i]);

  // The coach runs the set: names the exercise, counts in, counts the reps or the hold, and ends the set by itself
  useEffect(() => {
    if (mode !== 'work' || !step) return;
    if (step.timed === null && method !== 'voice') return;
    const events: CoachEvent[] = workTimeline(step);
    let next = 0;
    const t0 = Date.now();
    repsRef.current = 0;
    setReps(0);
    setCue('');
    setLeft(step.timed ?? 0);
    leftRef.current = step.timed ?? 0;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - t0;
      while (next < events.length && events[next].at <= elapsed) {
        const ev = events[next++];
        if (ev.say) { say(ev.say); setCue(ev.say); }
        if (ev.rep !== undefined) { repsRef.current = ev.rep; setReps(ev.rep); }
        if (ev.left !== undefined) { leftRef.current = ev.left; setLeft(ev.left); }
        if (ev.end) { window.clearInterval(id); coachFinished(); return; }
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [mode, i, method]);

  // Rest countdown, spoken at the end. Then the next set starts by itself when the coach is counting.
  useEffect(() => {
    if (mode !== 'rest') return;
    const id = window.setInterval(() => {
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current > 0 && leftRef.current <= 3) say(word(leftRef.current));
      if (leftRef.current <= 0) { window.clearInterval(id); nextSet(); }
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, i]);

  useEffect(() => {
    if (mode === 'ready' && autoRef.current) { autoRef.current = false; start(); }
  }, [mode, i]);

  function start() {
    repsRef.current = 0;
    setReps(0);
    setCue('');
    setMode('work');
  }
  function nextSet() {
    const nxt = steps[i + 1];
    autoRef.current = !!nxt && (nxt.timed !== null || method === 'voice');
    setI((n) => n + 1);
    setMode('ready');
  }
  function startRest() {
    const nxt = steps[i + 1];
    leftRef.current = step.ex.rest;
    setLeft(step.ex.rest);
    say(restLine(step, nxt));
    setMode('rest');
  }

  /** Adds a finished set. The last set of the plan finishes the whole workout. */
  function commit(entry: PendingSet) {
    const list = [...pend, entry];
    setPend(list);
    savePending({ startedAt: startRef.current, title: heading, sets: list }); // survives the app being closed
    setRpe(null);
    if (i >= steps.length - 1) finishWorkout(list);
    else startRest();
  }
  function entryFor(timed: boolean, repCount: number, seconds: number | null, source: PendingSet['source']): PendingSet {
    const w = Number(weight);
    return { exerciseId: step.ex.id, reps: timed ? 0 : repCount, seconds: timed ? seconds : null, weightKg: w > 0 ? w : null, difficulty: rpe, source, at: Date.now() };
  }

  // The coach reached the end of the set: save it and move on, no screens to confirm
  function coachFinished() {
    const timed = step.timed !== null;
    commit(entryFor(timed, repsRef.current, step.timed, timed ? 'timed' : 'voice'));
  }
  // The user pressed Done before the coach finished, or is counting by tapping or with the camera
  function done() {
    if (step.timed !== null || method === 'voice') {
      stopSay();
      const timed = step.timed !== null;
      const held = timed ? Math.max(0, step.timed! - Math.max(leftRef.current, 0)) : null;
      if (timed ? held === 0 : repsRef.current === 0) { // nothing was done yet: skip this set
        if (i >= steps.length - 1) { if (pend.length > 0) finishWorkout(pend); else onClose(); } else startRest();
        return;
      }
      commit(entryFor(timed, repsRef.current, held, timed ? 'timed' : 'voice'));
      return;
    }
    secRef.current = 0;
    setMode('log');
  }
  function saveSet() {
    commit(entryFor(false, reps, null, method));
  }

  const kg = getProfile().weightKg;
  const mins = Number(minutes.replace(',', '.'));
  const minsOk = mins >= 1 && mins <= 300;
  const sum = summarise(pend);

  /** Counts the workout: writes its sets and calories, marks the exercises done in the library, and syncs. */
  function persist(list: PendingSet[], minutesDone: number) {
    const { workout, records } = confirmWorkout({ startedAt: startRef.current, title: heading, sets: list }, minutesDone, kg);
    clearPending();
    registerTicks(list, startRef.current, new Set(list.map((s) => s.exerciseId)).size === 1);
    setResult({
      kcal: workout.kcal, minutes: workout.minutes, sets: workout.sets, reps: workout.reps,
      records: records.map((id) => exercises.find((e) => e.id === id)?.name ?? id),
    });
    setMode('saved');
    requestSync();
  }
  function finishWorkout(list: PendingSet[]) {
    persist(list, defaultMinutes(startRef.current, list));
    say('Done for today. Your workout is saved. Well done.');
  }
  function review(list: PendingSet[]) {
    setMinutes(String(defaultMinutes(startRef.current, list)));
    setAskDiscard(false);
    setMode('done');
  }
  function saveWorkoutNow() {
    if (!minsOk || pend.length === 0) return;
    persist(pend, mins);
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
  const next = steps[i + 1];
  const title = mode === 'done' ? 'Check your workout' : mode === 'saved' ? 'Done for today' : mode === 'rest' ? 'Rest' : step.ex.name;
  const doneCount = mode === 'done' || mode === 'saved' ? steps.length : i + (mode === 'rest' || mode === 'log' ? 1 : 0);
  const list = [...new Map(steps.map((s, idx) => [s.ex.id, { name: s.ex.name, last: idx }])).values()];

  return (
    <>
      <h1>{title}</h1>
      <div className="bar" aria-hidden="true"><i style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>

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
                <button className={`chip ${method === 'voice' ? 'on' : ''}`} aria-pressed={method === 'voice'} onClick={() => setMethod('voice')}>Coach counts</button>
                <button className={`chip ${method === 'manual' ? 'on' : ''}`} aria-pressed={method === 'manual'} onClick={() => setMethod('manual')}>Tap to count</button>
                <button className={`chip ${method === 'camera' ? 'on' : ''}`} disabled={!CAMERA_KIND[step.ex.id]} aria-pressed={method === 'camera'} onClick={() => setMethod('camera')}>Camera</button>
              </div>
            </>
          )}
          {(step.ex.gear === 'backpack' || step.ex.gear === 'jug') && (
            <>
              <label className="lbl" htmlFor="s-w">Weight used (kg, optional)</label>
              <input id="s-w" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </>
          )}
          <button className="btn" onClick={start}>{timed ? `Start ${step.timed} s hold` : 'Start set'}</button>
          {list.length > 1 && (
            <ul className="checklist" aria-label="Exercises in this workout">
              {list.map((x) => (
                <li key={x.name} className={x.last < i ? 'done' : ''}><span className="box" aria-hidden="true">{x.last < i ? '✓' : ''}</span>{x.name}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {mode === 'work' && (
        <>
          {timed && <p className="big-time">{left}</p>}
          {!timed && method === 'manual' && (
            <button className="big" onClick={() => { repsRef.current += 1; setReps(repsRef.current); }}>{reps}<small>Tap for each rep you complete</small></button>
          )}
          {!timed && method === 'voice' && <p className="big-time">{reps}</p>}
          {!timed && method === 'camera' && CAMERA_KIND[step.ex.id] && (
            <>
              <p className="big-time">{reps}</p>
              <CameraCounter kind={CAMERA_KIND[step.ex.id]} onRep={() => { repsRef.current += 1; setReps(repsRef.current); say(word(repsRef.current)); }} />
            </>
          )}
          {(timed || method === 'voice') && <p className="cue" aria-live="polite">{cue || 'Get ready'}</p>}
          <button className="btn" onClick={done}>{timed || method === 'voice' ? 'Stop this set' : 'Done'}</button>
          {!timed && method === 'manual' && (
            <button className="link" onClick={() => { repsRef.current = Math.max(0, repsRef.current - 1); setReps(repsRef.current); }}>Undo last rep</button>
          )}
        </>
      )}

      {mode === 'log' && (
        <div className="card">
          <p className="dim">Confirm what you did.</p>
          <label className="lbl" htmlFor="s-reps">Reps completed</label>
          <input id="s-reps" inputMode="numeric" value={reps} onChange={(e) => setReps(Number(e.target.value.replace(/\D/g, '')) || 0)} />
          {(step.ex.gear === 'backpack' || step.ex.gear === 'jug') && (
            <>
              <label className="lbl" htmlFor="s-w2">Weight used (kg, optional)</label>
              <input id="s-w2" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </>
          )}
          <p className="lbl">How hard was it? 1 is easy, 10 is maximum.</p>
          <div className="chips">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button key={n} className={`chip ${rpe === n ? 'on' : ''}`} aria-pressed={rpe === n} onClick={() => setRpe(n)}>{n}</button>
            ))}
          </div>
          <button className="btn" onClick={saveSet}>Save set and continue</button>
        </div>
      )}

      {mode === 'rest' && (
        <>
          <p className="big-time">{left}</p>
          <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>Next: {next.ex.name}, set {next.setNo} of {next.total}</p>
          <button className="btn" onClick={nextSet}>Skip rest</button>
        </>
      )}

      {mode === 'done' && (
        <div className="card">
          {restored && <p className="dim">This is an unfinished workout from {new Date(restored.startedAt).toLocaleString()}.</p>}
          <p className="dim">Nothing from this workout is counted until you confirm it.</p>
          <div className="row"><span>Sets</span><b>{sum.sets}</b></div>
          <div className="row"><span>Reps counted</span><b>{sum.reps}</b></div>
          {sum.holdSeconds > 0 && <div className="row"><span>Hold time</span><b>{sum.holdSeconds} s</b></div>}
          <div className="row"><span>Average difficulty</span><b>{sum.avgRpe ?? 'Not rated'}</b></div>
          <label className="lbl" htmlFor="w-min">Workout time in minutes. Change it if it looks wrong.</label>
          <input id="w-min" inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <div className="row"><span>Calories burnt (estimate)</span><b>{kg === null ? 'Add your weight on Profile' : minsOk ? strengthKcal(kg, mins, sum.avgRpe) : '—'}</b></div>
          {!minsOk && <p className="msg err" role="alert">Enter a time between 1 and 300 minutes.</p>}
          <button className="btn" disabled={!minsOk || pend.length === 0} onClick={saveWorkoutNow}>Confirm and save workout</button>
          <button className="link" onClick={discard}>{askDiscard ? 'Tap again to discard. Nothing will be counted.' : 'Discard this workout'}</button>
        </div>
      )}

      {mode === 'saved' && result && (
        <>
          <div className="card">
            <p className="dim">Saved to your account. It uploads by itself when you are online.</p>
            <div className="row"><span>Sets saved</span><b>{result.sets}</b></div>
            <div className="row"><span>Reps counted</span><b>{result.reps}</b></div>
            <div className="row"><span>Workout time</span><b>{result.minutes} min</b></div>
            <div className="row"><span>Calories burnt (estimate)</span><b>{kg === null ? '—' : result.kcal}</b></div>
            <div className="row"><span>New personal records</span><b>{result.records.length ? result.records.join(', ') : 'None this time'}</b></div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </>
      )}

      {mode !== 'done' && mode !== 'saved' && (
        <button className="link" onClick={() => { stopSay(); if (pend.length > 0) review(pend); else onClose(); }}>End session</button>
      )}
    </>
  );
}
