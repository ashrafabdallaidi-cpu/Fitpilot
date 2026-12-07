import { useEffect, useRef, useState } from 'react';
import { FitPilot, isNative, type RunSnapshot } from './native';
import { COACH } from './coach';
import { NextWorkout } from './nextWorkout';
import { syncNow } from './syncNow';
import { RUN_PREFS_VERSION, buildPhases, fmtPace, fmtTime, kcalFor, migrateRunPrefs, parsePace, runLog, saveRun, thin } from './runs';
import { runIntervals, mmss } from './data/program';
import { load, save } from './store';
import { getProfile } from './data/profile';

type Prefs = { mode: 'run' | 'walk'; target: string; targetKm: string; coach: boolean; guided: boolean };
const GOAL_CHOICES = [1, 2, 3, 5];
const DEFAULT_PREFS: Prefs = { mode: 'run', target: '7:30', targetKm: '2', coach: true, guided: false };

/** The distance goal in km, or 0 when the box is empty or not a sensible number. */
const goalKm = (s: string): number => { const n = Number(s.replace(',', '.')); return n > 0 && n <= 100 ? n : 0; };

const minText = (sec: number) => String(Math.round(sec / 6) / 10);

function Route({ pts }: { pts: [number, number][] }) {
  if (pts.length < 2) return null;
  const lats = pts.map((p) => p[0]), lngs = pts.map((p) => p[1]);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const k = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const s = 280 / Math.max((maxLng - minLng) * k, maxLat - minLat, 1e-6);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(20 + (p[1] - minLng) * k * s).toFixed(1)} ${(20 + (maxLat - p[0]) * s).toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 320 320" width="100%" role="img" aria-label="Your route">
      <path d={d} fill="none" stroke="var(--red)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function RunTracker({ week, onClose }: { week: number; onClose?: () => void }) {
  const [p, setP] = useState<Prefs>(() => migrateRunPrefs(load<Partial<Prefs>>('runPrefs', {}), load<number>('runPrefsV', 1), DEFAULT_PREFS));
  const [snap, setSnap] = useState<RunSnapshot | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [msg, setMsg] = useState('');
  // The start time of the last finished run the user has dealt with (saved or discarded). Kept on the phone.
  const [ack, setAck] = useState(() => load<number>('runAck', 0));
  const [check, setCheck] = useState({ km: '', min: '' });
  const [manual, setManual] = useState({ km: '', min: '' });
  const [, setTick] = useState(0);
  const [next, setNext] = useState(false); // after a saved run the coach offers the next workout
  const seen = useRef(0);
  const kg = getProfile().weightKg;
  // Calories need the user's weight from the Profile screen; without it there is no estimate
  const kcalOf = (mode: 'run' | 'walk', km: number) => (kg ? kcalFor(mode, km, kg) : 0);
  const kcalText = (mode: 'run' | 'walk', km: number) => (kg ? String(kcalFor(mode, km, kg)) : 'Add your weight on Profile');

  useEffect(() => { save('runPrefs', p); save('runPrefsV', RUN_PREFS_VERSION); }, [p]);

  // Poll the native service once a second. It keeps running with the screen locked; this only draws it.
  useEffect(() => {
    if (!isNative) return;
    let live = true;
    const poll = async () => {
      try {
        const s = await FitPilot.getRunState({ sinceIndex: seen.current });
        if (!live) return;
        seen.current = s.pointCount;
        if (s.points.length) setRoute((r) => [...r, ...s.points]);
        setSnap(s);
      } catch { /* service not started yet */ }
    };
    poll();
    const id = window.setInterval(poll, 1000);
    return () => { live = false; window.clearInterval(id); };
  }, []);

  const done = (r: RunSnapshot) => ack === r.startedAt || runLog().some((x) => x.startedAt === r.startedAt);
  const view = snap?.active ? 'active' : snap?.finished && !done(snap) ? 'summary' : 'idle';

  // A finished run is only a draft. Fill the boxes with what GPS measured so the user can check and correct them.
  useEffect(() => {
    if (view === 'summary' && snap) setCheck({ km: (snap.distanceM / 1000).toFixed(2), min: minText(snap.activeSec) });
  }, [view, snap?.startedAt]);

  async function start() {
    setMsg('');
    if (!isNative) return setMsg('Tracking only runs in the installed Android app.');
    const r = await FitPilot.requestPermissions({ permissions: ['location', 'notifications'] }).catch(() => null);
    if (!r || r.location !== 'granted') return setMsg('Location is off, so GPS tracking cannot start. You can log a session by hand below.');
    seen.current = 0;
    setRoute([]);
    try {
      await FitPilot.startRun({
        mode: p.mode, targetPaceSec: p.mode === 'run' ? parsePace(p.target) ?? 0 : 0, targetKm: goalKm(p.targetKm), coach: p.coach,
        phases: p.mode === 'run' && p.guided ? buildPhases(week) : [], rate: COACH.rate, volume: 100, language: COACH.language,
      });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not start tracking.');
    }
  }

  function logByHand() {
    const km = Number(manual.km), min = Number(manual.min);
    if (!(km > 0) || !(min > 0)) return setMsg('Enter a distance and minutes greater than zero.');
    saveRun({ mode: p.mode, startedAt: Date.now(), durationS: Math.round(min * 60), distanceM: Math.round(km * 1000), avgPaceSec: (min * 60) / km, kcal: kcalOf(p.mode, km), route: [], manual: true });
    setManual({ km: '', min: '' });
    setMsg('Saved.');
    setTick((t) => t + 1);
  }

  const iv = runIntervals(week);

  // What the user typed, unless they left it as measured, in which case the exact measured values are kept
  const checked = (s: RunSnapshot) => {
    const km = Number(check.km.replace(',', '.')), min = Number(check.min.replace(',', '.'));
    const distanceM = check.km === (s.distanceM / 1000).toFixed(2) ? Math.round(s.distanceM) : Math.round(km * 1000);
    const durationS = check.min === minText(s.activeSec) ? s.activeSec : Math.round(min * 60);
    return { ok: distanceM > 0 && durationS > 0, distanceM, durationS, km: distanceM / 1000 };
  };

  function resolve(s: RunSnapshot) {
    save('runAck', s.startedAt);
    setAck(s.startedAt);
  }

  function confirmRun() {
    if (!snap) return;
    const c = checked(snap);
    if (!c.ok) return setMsg('Enter a distance and minutes greater than zero.');
    saveRun({
      mode: snap.mode, startedAt: snap.startedAt, durationS: c.durationS, distanceM: c.distanceM,
      avgPaceSec: c.km > 0.01 ? c.durationS / c.km : null, kcal: kcalOf(snap.mode, c.km), route: thin(route),
    });
    resolve(snap);
    setMsg('');
    void syncNow(); // upload straight away
    setNext(true);  // the coach now offers the next workout
  }

  function discardRun() {
    if (!snap) return;
    resolve(snap);
    setMsg('');
    onClose?.();
  }

  if (next) return <NextWorkout week={week} onClose={() => { setNext(false); onClose?.(); }} />;

  return (
    <>
      <h1>{p.mode === 'walk' ? 'Walk' : 'Run'}</h1>
      {view === 'idle' && (
        <>
          <p className="dim">GPS is used only while a session runs, and a notification shows while tracking. Tracking keeps going with the screen locked.</p>
          <div className="chips">
            <button className={`chip ${p.mode === 'run' ? 'on' : ''}`} aria-pressed={p.mode === 'run'} onClick={() => setP({ ...p, mode: 'run' })}>Run</button>
            <button className={`chip ${p.mode === 'walk' ? 'on' : ''}`} aria-pressed={p.mode === 'walk'} onClick={() => setP({ ...p, mode: 'walk' })}>Walk</button>
          </div>
          <div className="card">
            <p className="lbl" style={{ marginTop: 0 }}>Distance goal. The coach tells you when you are nearly there and when you are done.</p>
            <div className="chips">
              {GOAL_CHOICES.map((km) => (
                <button key={km} className={`chip ${p.targetKm === String(km) ? 'on' : ''}`} aria-pressed={p.targetKm === String(km)} onClick={() => setP({ ...p, targetKm: String(km) })}>{km} km</button>
              ))}
              {/* A goal typed in by an earlier version keeps showing, so it is not lost */}
              {p.targetKm !== '' && !GOAL_CHOICES.map(String).includes(p.targetKm) && <button className="chip on" aria-pressed="true">{p.targetKm} km</button>}
              <button className={`chip ${p.targetKm === '' ? 'on' : ''}`} aria-pressed={p.targetKm === ''} onClick={() => setP({ ...p, targetKm: '' })}>No goal</button>
            </div>
          </div>
          {p.mode === 'run' && (
            <div className="card">
              <div className="chips">
                <button className={`chip ${p.guided ? 'on' : ''}`} aria-pressed={p.guided} onClick={() => setP({ ...p, guided: !p.guided })}>Guided intervals</button>
                <button className={`chip ${p.coach ? 'on' : ''}`} aria-pressed={p.coach} onClick={() => setP({ ...p, coach: !p.coach })}>Pace coaching</button>
              </div>
              {!p.guided && <p className="dim" style={{ marginTop: 10 }}>{p.coach ? 'Steady run: the coach speaks only when your pace drifts from the target and at every finished kilometre.' : 'Steady run: the coach speaks only at every finished kilometre.'} It also tells you when you are nearly at your goal.</p>}
              {p.guided && <p className="dim" style={{ marginTop: 10 }}>Week {week}: 5 min warm-up walk, {iv.rounds} rounds of jog {mmss(iv.jog)} and walk {mmss(iv.walk)}, 5 min cool-down.</p>}
              <label className="lbl" htmlFor="tp">Target pace (min:sec per km)</label>
              <input id="tp" inputMode="numeric" placeholder="7:30" value={p.target} onChange={(e) => setP({ ...p, target: e.target.value })} />
              {parsePace(p.target) === null && <p className="msg err" role="alert">Use a pace like 7:30, between 3:00 and 20:00.</p>}
            </div>
          )}
          <button className="btn" onClick={start}>Start {p.mode}</button>
          {msg && <p className="msg err" role="alert">{msg}</p>}
          <h2>Log by hand</h2>
          <div className="card">
            <div className="grid2">
              <div><label className="lbl" htmlFor="mk">Distance (km)</label><input id="mk" inputMode="decimal" value={manual.km} onChange={(e) => setManual({ ...manual, km: e.target.value })} /></div>
              <div><label className="lbl" htmlFor="mm">Minutes</label><input id="mm" inputMode="decimal" value={manual.min} onChange={(e) => setManual({ ...manual, min: e.target.value })} /></div>
            </div>
            <button className="btn" onClick={logByHand}>Save {p.mode}</button>
          </div>
          <h2>Recent</h2>
          <div className="card">
            {runLog().slice(-5).reverse().map((r) => (
              <div className="row" key={r.id}>
                <span>{r.date.slice(5)} · {r.mode === 'walk' ? 'Walk' : 'Run'}{r.manual ? ' (by hand)' : ''}</span>
                <b>{(r.distanceM / 1000).toFixed(2)} km · {fmtTime(r.durationS)} · {fmtPace(r.avgPaceSec)}</b>
              </div>
            ))}
            {runLog().length === 0 && <p className="dim">No sessions yet.</p>}
          </div>
          {onClose && <button className="link" onClick={onClose}>Back</button>}
        </>
      )}

      {view === 'active' && snap && (() => {
        const km = snap.distanceM / 1000;
        const cur = snap.speedMs > 0.5 ? 1000 / snap.speedMs : null;
        const gps = !snap.gpsOn || snap.fixes === 0 ? 'Searching' : snap.accuracy <= 10 ? 'Good' : snap.accuracy <= 25 ? 'Fair' : 'Weak';
        const goal = goalKm(p.targetKm);
        const reached = goal > 0 && km >= goal;
        return (
          <>
            <p className="big-time">{fmtTime(snap.activeSec)}</p>
            <p className="dim" style={{ textAlign: 'center', marginTop: 6 }}>{snap.paused ? 'Paused' : snap.phaseLabel ? `${snap.phaseLabel} · ${snap.phaseRemaining} s left` : 'Tracking'}</p>
            <div className="card">
              <div className="row"><span>Distance</span><b>{km.toFixed(2)} km</b></div>
              {goal > 0 && <div className="row"><span>Goal {goal} km</span><b>{reached ? 'Reached' : `${(goal - km).toFixed(2)} km to go`}</b></div>}
              <div className="row"><span>Pace now</span><b>{fmtPace(cur)} /km</b></div>
              <div className="row"><span>Speed</span><b>{(snap.speedMs * 3.6).toFixed(1)} km/h</b></div>
              <div className="row"><span>Average pace</span><b>{fmtPace(km > 0.01 ? snap.activeSec / km : null)} /km</b></div>
              <div className="row"><span>Calories (estimate)</span><b>{kcalText(snap.mode, km)}</b></div>
              <div className="row"><span>GPS signal</span><b>{gps}</b></div>
            </div>
            <Route pts={route} />
            {reached && <p className="msg ok" role="status">Goal reached. Finish your {snap.mode}, then choose your next workout.</p>}
            <button className="btn" onClick={() => FitPilot.stopRun().catch(() => undefined)}>{reached ? `Finish ${snap.mode}` : 'Stop and review'}</button>
            <button className="btn" onClick={() => (snap.paused ? FitPilot.resumeRun() : FitPilot.pauseRun()).catch(() => undefined)}>{snap.paused ? 'Resume' : 'Pause'}</button>
          </>
        );
      })()}

      {view === 'summary' && snap && (() => {
        const c = checked(snap);
        return (
          <>
            <div className="card">
              <p className="dim">Check your {snap.mode}. It is not counted until you confirm. GPS can drift, so correct the distance or time if it looks wrong.</p>
              <div className="grid2">
                <div><label className="lbl" htmlFor="ck-km">Distance (km)</label><input id="ck-km" inputMode="decimal" value={check.km} onChange={(e) => setCheck({ ...check, km: e.target.value })} /></div>
                <div><label className="lbl" htmlFor="ck-min">Minutes</label><input id="ck-min" inputMode="decimal" value={check.min} onChange={(e) => setCheck({ ...check, min: e.target.value })} /></div>
              </div>
              <div className="row"><span>Average pace</span><b>{fmtPace(c.ok && c.km > 0.01 ? c.durationS / c.km : null)} /km</b></div>
              <div className="row"><span>Calories (estimate)</span><b>{c.ok ? kcalText(snap.mode, c.km) : '—'}</b></div>
            </div>
            <Route pts={route} />
            {msg && <p className="msg err" role="alert">{msg}</p>}
            <button className="btn" disabled={!c.ok} onClick={confirmRun}>Confirm and save</button>
            <button className="link" onClick={discardRun}>Discard this {snap.mode}</button>
          </>
        );
      })()}
    </>
  );
}
