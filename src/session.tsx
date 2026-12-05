import { useEffect, useRef, useState } from 'react';
import { exercises, gearLabel } from './data/program';
import { type Step } from './steps';
import { lastWeight } from './log';
import { getProfile } from './data/profile';
import { clearPending, confirmWorkout, defaultMinutes, pendingWorkout, savePending, summarise, type PendingSet } from './workouts';
import { beat, delay, hush, say, sayAndWait } from './coach';
import { holdLine, introLine, numWord, perSide, repLine, repsInSet, restLine } from './coachScript';
import { repMs } from './coachPrefs';
import { syncNow } from './syncNow';
import { pending } from './sync';
import { CAMERA_KIND } from './pose';
import { CameraCounter } from './camera';
import { ExerciseDiagram } from './diagram';

type Mode = 'ready' | 'work' | 'rest' | 'review' | 'saved';
type Method = 'coach' | 'manual' | 'camera';

interface Result { kcal: number; minutes: number; sets: number; reps: number; records: string[] }

/**
 * A coach-led workout. For each set the coach names the exercise, says how many to do, counts you in
 * (three, two, one, go), then counts every rep aloud. Rest, the next set and the next exercise follow on their own.
 * When the last set is done the workout is saved and uploaded: there is nothing to confirm.
 */
export function SessionRunner({ title, steps, onClose }: { title: string; steps: Step[]; onClose: () => void }) {
  // A workout left unsaved (app closed mid-session) is offered back instead of being lost
  const [restored] = useState(() => {
    const p = pendingWorkout();
    return p && p.sets.length > 0 ? p : null;
  });
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<Mode>(() => (restored ? 'review' : 'ready'));
  const [method, setMethod] = useState<Method>('coach');
  const [reps, setReps] = useState(0);
  const [left, setLeft] = useState(0);
  const [side, setSide] = useState('');
  const [weight, setWeight] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const [upload, setUpload] = useState<'sending' | 'sent' | 'waiting'>('sending');

  const startRef = useRef(restored?.startedAt ?? Date.now());
  const doneSets = useRef<PendingSet[]>(restored?.sets ?? []);
  const repsRef = useRef(0);
  const heldRef = useRef(0);
  const iRef = useRef(0);
  const run = useRef(0); // bumped to cancel whatever the coach is in the middle of
  const methodRef = useRef<Method>('coach');
  const weightRef = useRef('');
  methodRef.current = method;
  weightRef.current = weight;
  const step = steps[i];

  const cancel = () => { run.current += 1; hush(); };

  // Keep the screen on, and stop the coach talking if the screen is closed
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { lock?.release().catch(() => undefined); run.current += 1; hush(); };
  }, []);

  useEffect(() => {
    if (!step) return;
    const earlier = [...doneSets.current].reverse().find((s) => s.exerciseId === step.ex.id && s.weightKg !== null);
    setWeight(earlier ? String(earlier.weightKg) : lastWeight(step.ex.id));
    if (methodRef.current === 'camera' && !CAMERA_KIND[step.ex.id]) setMethod('coach');
  }, [i]);

  /** One set, from the announcement to the end of the last rep. */
  async function runSet(index: number) {
    const me = ++run.current;
    const st = steps[index];
    const alive = () => run.current === me;
    iRef.current = index;
    setI(index);
    repsRef.current = 0; heldRef.current = 0;
    setReps(0); setSide(''); setLeft(st.timed ?? 0);
    setMode('work');

    await sayAndWait(introLine(st), 10000);
    if (!alive()) return;
    for (const word of ['Three', 'Two', 'One']) { await beat(word, 1000); if (!alive()) return; }
    await beat('Go!', 600);
    if (!alive()) return;

    const sides = perSide(st.target) ? 2 : 1;
    if (st.timed !== null) {
      // A timed hold: the coach counts the clock down
      for (let s = 0; s < sides; s++) {
        if (sides === 2) { setSide(s === 0 ? 'First side' : 'Second side'); if (s === 1) { await beat('Switch sides. Go!', 3000); if (!alive()) return; } }
        for (let sec = st.timed; sec > 0; sec--) {
          setLeft(sec);
          const line = holdLine(sec, st.timed);
          if (line) say(line);
          await delay(1000);
          if (!alive()) return;
          heldRef.current += 1;
        }
      }
      setLeft(0);
      await sayAndWait('Time. Well done.', 4000);
      if (alive()) completeSet();
      return;
    }

    if (methodRef.current !== 'coach') return; // the person counts: wait for their taps and the Done button
    const total = repsInSet(st);
    for (let r = 1; r <= total; r++) {
      if (sides === 2) {
        if (r === 1) setSide('First side');
        if (r === st.hi + 1) { setSide('Second side'); await beat('Switch sides.', 2500); if (!alive()) return; }
      }
      repsRef.current = r;
      setReps(r);
      const n = sides === 2 && r > st.hi ? r - st.hi : r;
      const t = sides === 2 ? st.hi : total;
      await beat(repLine(n, t), repMs());
      if (!alive()) return;
    }
    completeSet();
  }

  /** Saves the set that just finished and moves on: rest, or the end of the workout. */
  function completeSet() {
    cancel();
    const idx = iRef.current;
    const st = steps[idx];
    const timed = st.timed !== null;
    const w = Number(weightRef.current.replace(',', '.'));
    const counted = timed ? heldRef.current : repsRef.current;
    if (counted > 0) {
      const entry: PendingSet = {
        exerciseId: st.ex.id, reps: timed ? 0 : repsRef.current, seconds: timed ? heldRef.current : null,
        weightKg: w > 0 ? w : null, difficulty: null, source: timed ? 'timed' : methodRef.current === 'coach' ? 'voice' : methodRef.current, at: Date.now(),
      };
      doneSets.current = [...doneSets.current, entry];
      savePending({ startedAt: startRef.current, title, sets: doneSets.current }); // survives the app being closed
    }
    if (idx >= steps.length - 1) void finishWorkout();
    else void rest(idx);
  }

  async function rest(idx: number) {
    const me = ++run.current;
    const alive = () => run.current === me;
    const cur = steps[idx];
    const nxt = steps[idx + 1];
    setI(idx + 1);
    iRef.current = idx + 1;
    setMode('rest');
    setLeft(cur.ex.rest);
    say(restLine(cur, nxt));
    for (let s = cur.ex.rest; s > 0; s--) {
      setLeft(s);
      if (s <= 3 && cur.ex.rest > 8) say(numWord(s));
      await delay(1000);
      if (!alive()) return;
    }
    void runSet(idx + 1);
  }

  function skipRest() {
    cancel();
    void runSet(iRef.current);
  }

  /** Counts the workout, uploads it, and tells the person they are done for today. */
  async function finishWorkout() {
    cancel();
    const sets = doneSets.current;
    if (sets.length === 0) { onClose(); return; }
    const minutes = defaultMinutes(startRef.current, sets);
    const { workout, records } = confirmWorkout({ startedAt: startRef.current, title: restored?.title ?? title, sets }, minutes, getProfile().weightKg);
    clearPending();
    const sum = summarise(sets);
    setResult({
      kcal: workout.kcal, minutes: workout.minutes, sets: sum.sets, reps: sum.reps,
      records: records.map((id) => exercises.find((e) => e.id === id)?.name ?? id),
    });
    setMode('saved');
    say('Done for today. Well done.');
    setUpload('sending');
    // Tell the truth about the upload: with no connection the workout waits on the phone and goes up by itself later
    void syncNow().then(() => setUpload(pending() === 0 ? 'sent' : 'waiting'));
  }

  function discard() {
    if (!askDiscard) { setAskDiscard(true); return; }
    clearPending();
    onClose();
  }

  const tap = () => {
    repsRef.current += 1;
    setReps(repsRef.current);
    say(numWord(repsRef.current));
  };

  if (!step) {
    return (<><h1>Nothing to train today</h1><p className="dim">There are no strength exercises in this workout.</p><button className="btn" onClick={onClose}>Back</button></>);
  }
  const timed = step.timed !== null;
  const kg = getProfile().weightKg;
  const heading = mode === 'saved' ? 'Done for today' : mode === 'review' ? 'Unfinished workout' : mode === 'rest' ? 'Rest' : step.ex.name;
  const progress = mode === 'saved' || mode === 'review' ? 1 : i / steps.length;
  const loaded = step.ex.gear === 'backpack' || step.ex.gear === 'jug';
  const total = repsInSet(step);

  return (
    <>
      <h1>{heading}</h1>
      <div className="bar" aria-hidden="true"><i style={{ width: `${progress * 100}%` }} /></div>

      {mode === 'ready' && (
        <>
          <p className="dim">{title} · {steps.length} sets · Set {step.setNo} of {step.total} · {step.target}{step.ex.gear !== 'none' ? ` · ${gearLabel[step.ex.gear]}` : ''}</p>
          <div className="card"><ExerciseDiagram id={step.ex.id} /></div>
          {!timed && (
            <>
              <p className="lbl">Who counts the reps</p>
              <div className="chips">
                <button className={`chip ${method === 'coach' ? 'on' : ''}`} aria-pressed={method === 'coach'} onClick={() => setMethod('coach')}>Coach counts</button>
                <button className={`chip ${method === 'manual' ? 'on' : ''}`} aria-pressed={method === 'manual'} onClick={() => setMethod('manual')}>I tap each rep</button>
                <button className={`chip ${method === 'camera' ? 'on' : ''}`} disabled={!CAMERA_KIND[step.ex.id]} aria-pressed={method === 'camera'} onClick={() => setMethod('camera')}>Camera</button>
              </div>
            </>
          )}
          {loaded && (
            <>
              <label className="lbl" htmlFor="s-w">Weight you are using (kg, optional)</label>
              <input id="s-w" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </>
          )}
          <button className="btn" onClick={() => void runSet(0)}>Start with the coach</button>
        </>
      )}

      {mode === 'work' && (
        <>
          <p className="dim" style={{ textAlign: 'center' }}>Set {step.setNo} of {step.total}{side ? ` · ${side}` : ''}</p>
          {timed && <p className="big-time">{left}</p>}
          {!timed && method === 'manual' && (
            <button className="big" onClick={tap}>{reps}<small>Tap for each rep you complete</small></button>
          )}
          {!timed && method === 'camera' && CAMERA_KIND[step.ex.id] && (
            <>
              <p className="big-time">{reps}</p>
              <p className="dim" style={{ textAlign: 'center' }}>{reps > 0 ? numWord(reps) : 'Get ready'}</p>
              <CameraCounter kind={CAMERA_KIND[step.ex.id]} onRep={tap} />
            </>
          )}
          {!timed && method === 'coach' && (
            <>
              <p className="big-time">{reps}</p>
              <p className="dim" style={{ textAlign: 'center', marginTop: 8, fontSize: 20, color: '#fff' }}>{reps > 0 ? numWord(reps) : 'Get ready'}</p>
              <p className="dim" style={{ textAlign: 'center' }}>of {total}. The coach is counting.</p>
            </>
          )}
          <button className="btn" onClick={completeSet}>Done</button>
          {!timed && method === 'manual' && (
            <button className="link" onClick={() => { repsRef.current = Math.max(0, repsRef.current - 1); setReps(repsRef.current); }}>Undo last rep</button>
          )}
          <button className="link" onClick={() => { cancel(); void runSet(iRef.current); }}>Restart this set</button>
        </>
      )}

      {mode === 'rest' && (
        <>
          <p className="big-time">{left}</p>
          <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>Next: {step.ex.name}, set {step.setNo} of {step.total}</p>
          <div className="card"><ExerciseDiagram id={step.ex.id} /></div>
          {loaded && (
            <>
              <label className="lbl" htmlFor="r-w">Weight you are using (kg, optional)</label>
              <input id="r-w" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </>
          )}
          <button className="btn" onClick={skipRest}>Skip rest</button>
        </>
      )}

      {mode === 'review' && restored && (
        <div className="card">
          <p className="dim">You have an unfinished workout from {new Date(restored.startedAt).toLocaleString()}: {restored.sets.length} sets.</p>
          <button className="btn" onClick={() => void finishWorkout()}>Save it</button>
          <button className="link" onClick={discard}>{askDiscard ? 'Tap again to discard. Nothing will be counted.' : 'Discard it'}</button>
        </div>
      )}

      {mode === 'saved' && result && (
        <>
          <div className="card">
            <p className="dim">{upload === 'sent' ? 'Saved and uploaded to your account.' : upload === 'sending' ? 'Saved to your account. Uploading now.' : 'Saved to your account. It uploads by itself when you are online.'}</p>
            <div className="row"><span>Sets saved</span><b>{result.sets}</b></div>
            <div className="row"><span>Reps counted</span><b>{result.reps}</b></div>
            <div className="row"><span>Workout time</span><b>{result.minutes} min</b></div>
            <div className="row"><span>Calories burnt (estimate)</span><b>{kg === null ? '—' : result.kcal}</b></div>
            <div className="row"><span>New personal records</span><b>{result.records.length ? result.records.join(', ') : 'None this time'}</b></div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </>
      )}

      {mode !== 'review' && mode !== 'saved' && (
        <button className="link" onClick={() => { cancel(); if (doneSets.current.length > 0) void finishWorkout(); else onClose(); }}>
          End session
        </button>
      )}
    </>
  );
}
