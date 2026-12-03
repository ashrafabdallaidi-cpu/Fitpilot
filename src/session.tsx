import { useEffect, useRef, useState } from 'react';
import { gearLabel, type Day } from './data/program';
import { howTo } from './data/instructions';
import { buildSteps } from './steps';
import { lastWeight, logSet } from './log';
import { savedAlarm } from './alarms';
import { speak } from './native';
import { CAMERA_KIND } from './pose';
import { CameraCounter } from './camera';
import { ExerciseDiagram } from './diagram';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

function say(text: string) {
  const v = savedAlarm();
  speak(text, v.rate, v.volume / 100, v.language).catch(() => undefined);
}

type Mode = 'ready' | 'work' | 'log' | 'rest' | 'done';
type Method = 'manual' | 'voice' | 'camera';

export function SessionRunner({ day, week, onClose }: { day: Day; week: number; onClose: () => void }) {
  const [steps] = useState(() => buildSteps(day, week));
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<Mode>('ready');
  const [method, setMethod] = useState<Method>('manual');
  const [reps, setReps] = useState(0);
  const [left, setLeft] = useState(0);
  const [weight, setWeight] = useState('');
  const [rpe, setRpe] = useState<number | null>(null);
  const [totals, setTotals] = useState({ sets: 0, reps: 0, records: [] as string[] });
  const repsRef = useRef(0);
  const leftRef = useRef(0);
  const secRef = useRef(0);
  const step = steps[i];

  // Keep the screen on during a workout where the WebView supports it
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { lock?.release().catch(() => undefined); };
  }, []);

  useEffect(() => { if (step) setWeight(lastWeight(step.ex.id)); }, [i]);
  useEffect(() => { if (step && method === 'camera' && !CAMERA_KIND[step.ex.id]) setMethod('manual'); }, [i]);

  // Countdown for timed holds and rest, or paced voice counting. Foreground only.
  useEffect(() => {
    if (!step || (mode !== 'work' && mode !== 'rest')) return;
    const countdown = mode === 'rest' || step.timed !== null;
    if (!countdown && method !== 'voice') return;
    const id = window.setInterval(() => {
      if (!countdown) {
        repsRef.current += 1;
        setReps(repsRef.current);
        say(NUM[repsRef.current] ?? String(repsRef.current));
        if (repsRef.current >= step.hi) window.clearInterval(id);
        return;
      }
      leftRef.current -= 1;
      setLeft(leftRef.current);
      if (leftRef.current > 0 && leftRef.current <= 3) say(NUM[leftRef.current]);
      if (leftRef.current <= 0) {
        window.clearInterval(id);
        if (mode === 'rest') { setI((n) => n + 1); setMode('ready'); }
        else { say('Time'); finish(); }
      }
    }, countdown ? 1000 : 3000);
    return () => window.clearInterval(id);
  }, [mode, i, method]);

  function start() {
    repsRef.current = 0;
    setReps(0);
    if (step.timed !== null) { leftRef.current = step.timed; setLeft(step.timed); say('Go'); }
    else if (method === 'voice') say('Begin. I will count for you.');
    setMode('work');
  }
  function finish() {
    secRef.current = step.timed !== null ? step.timed - Math.max(leftRef.current, 0) : 0;
    setReps(repsRef.current);
    setMode('log');
  }
  function startRest() {
    const nxt = steps[i + 1];
    leftRef.current = step.ex.rest;
    setLeft(step.ex.rest);
    say(`Rest for ${step.ex.rest} seconds. Next: ${nxt.ex.name}, set ${nxt.setNo} of ${nxt.total}.`);
    setMode('rest');
  }
  function saveSet() {
    const timed = step.timed !== null;
    const w = Number(weight);
    const { record } = logSet({
      exerciseId: step.ex.id, reps: timed ? 0 : reps, seconds: timed ? secRef.current : null,
      weightKg: w > 0 ? w : null, difficulty: rpe, source: timed ? 'timed' : method,
    });
    setTotals((t) => ({ sets: t.sets + 1, reps: t.reps + (timed ? 0 : reps), records: record ? [...t.records, step.ex.name] : t.records }));
    setRpe(null);
    if (i >= steps.length - 1) { setMode('done'); say('Workout complete. Well done.'); }
    else startRest();
  }

  if (!step) {
    return (<><h1>Nothing to train today</h1><p className="dim">Today has no strength exercises.</p><button className="btn" onClick={onClose}>Back</button></>);
  }
  const timed = step.timed !== null;
  const h = howTo[step.ex.id];
  const next = steps[i + 1];
  const title = mode === 'done' ? 'Session complete' : mode === 'rest' ? 'Rest' : step.ex.name;
  const doneCount = mode === 'done' ? steps.length : i + (mode === 'rest' || mode === 'log' ? 1 : 0);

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
              <button className="chip" style={{ marginTop: 10 }} onClick={() => say(`${step.ex.name}. ${h[0]} Avoid: ${h[1]} Safety: ${h[2]}`)}>Hear it</button>
            </div>
          )}
          {!timed && (
            <>
              <p className="lbl">Counting</p>
              <div className="chips">
                <button className={`chip ${method === 'manual' ? 'on' : ''}`} aria-pressed={method === 'manual'} onClick={() => setMethod('manual')}>Tap to count</button>
                <button className={`chip ${method === 'voice' ? 'on' : ''}`} aria-pressed={method === 'voice'} onClick={() => setMethod('voice')}>Voice count</button>
                <button className={`chip ${method === 'camera' ? 'on' : ''}`} disabled={!CAMERA_KIND[step.ex.id]} aria-pressed={method === 'camera'} onClick={() => setMethod('camera')}>Camera</button>
              </div>
            </>
          )}
          <button className="btn" onClick={start}>{timed ? `Start ${step.timed} s` : 'Start set'}</button>
        </>
      )}

      {mode === 'work' && (
        <>
          {timed && <p className="big-time">{left}</p>}
          {!timed && method === 'manual' && (
            <button className="big" onClick={() => { repsRef.current += 1; setReps(repsRef.current); }}>{reps}<small>Tap for each rep you complete</small></button>
          )}
          {!timed && method === 'voice' && (
            <>
              <p className="big-time">{reps}</p>
              <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>Counting aloud every 3 seconds up to {step.hi}. Tap Done when you finish. Your saved reps are the number announced.</p>
            </>
          )}
          {!timed && method === 'camera' && CAMERA_KIND[step.ex.id] && (
            <>
              <p className="big-time">{reps}</p>
              <CameraCounter kind={CAMERA_KIND[step.ex.id]} onRep={() => { repsRef.current += 1; setReps(repsRef.current); say(NUM[repsRef.current] ?? String(repsRef.current)); }} />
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
          <p className="dim" style={{ textAlign: 'center', marginTop: 8 }}>Next: {next.ex.name}, set {next.setNo} of {next.total}</p>
          <button className="btn" onClick={() => { setI((n) => n + 1); setMode('ready'); }}>Skip rest</button>
        </>
      )}

      {mode === 'done' && (
        <>
          <div className="card">
            <div className="row"><span>Sets saved</span><b>{totals.sets}</b></div>
            <div className="row"><span>Reps counted</span><b>{totals.reps}</b></div>
            <div className="row"><span>New personal records</span><b>{totals.records.length ? totals.records.join(', ') : 'None this time'}</b></div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </>
      )}

      {mode !== 'done' && (
        <button className="link" onClick={() => (totals.sets > 0 ? setMode('done') : onClose())}>End session</button>
      )}
    </>
  );
}
