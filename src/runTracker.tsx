import { useEffect, useRef, useState } from 'react';
import { FitPilot, isNative, type RunSnapshot } from './native';
import { voicePrefs } from './voice';
import { goToMuscle } from './nav';
import { buildPhases, fmtPace, fmtTime, kcalFor, parsePace, runLog, saveRun, thin } from './runs';
import { runIntervals, mmss, type Group } from './data/program';
import { load, save } from './store';
import { getProfile } from './data/profile';

type Prefs = { mode: 'run' | 'walk'; target: string; coach: boolean; guided: boolean; goal: string };
const DEFAULT_PREFS: Prefs = { mode: 'run', target: '7:30', coach: true, guided: true, goal: '' };
const GOAL_CHOICES = ['', '2', '3', '5'];

/** A distance goal in km, or 0 for none. */
const goalKm = (s: string) => { const n = Number(s.replace(',', '.')); return n >= 0.2 && n <= 100 ? n : 0; };

const NEXT_TARGETS: { label: string; group: Group }[] = [
  { label: 'Biceps', group: 'biceps' }, { label: 'Triceps', group: 'triceps' },
  { label: 'Thighs', group: 'glutes' }, { label: 'Stomach / core', group: 'core' },
];

/** Shown when the run is nearly at its distance goal: pick the muscle group to train next. */
function NextTarget({ title }: { title: string }) {
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>{title}</h2>
      <p className="dim" style={{ marginTop: 6 }}>Choose your next target to see its exercises.</p>
      <div className="chips">
        {NEXT_TARGETS.map((t) => <button key={t.label} className="chip" onClick={() => goToMuscle(t.group)}>{t.label}</button>)}
      </div>
    </div>
  );
}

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
  const [p, setP] = useState<Prefs>(() => ({ ...DEFAULT_PREFS, ...load<Partial<Prefs>>('runPrefs', {}) }));
  const [snap, setSnap] = useState<RunSnapshot | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [msg, setMsg] = useState('');
  // The start time of the last finished run the user has dealt with (saved or discarded).
  const [ack, setAck] = useState(() => load<number>('runAck', 0));
  const [check, setCheck] = useState({ km: '', min: '' });
  const [manual, setManual] = useState({ km: '', min: '' });
  const [, setTick] = useState(0);
  const seen = useRef(0);
  const kg = getProfile().weightKg;
  // Calories need the user's weight from the Profile screen; without it there is no estimate
  const kcalOf = (mode: 'run' | 'walk', km: number) => (kg ? kcalFor(mode, km, kg) : 0);
  const kcalText = (mode: 'run' | 'walk', km: number) => (kg ? String(kcalFor(mode, km, kg)) : 'Add your weight on Profile');

  useEffect(() => { save('runPrefs', p); }, [p]);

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
    const v = voicePrefs();
    seen.current = 0;
    setRoute([]);
    try {
      await FitPilot.startRun({
        mode: p.mode, targetPaceSec: p.mode === 'run' ? parsePace(p.target) ?? 0 : 0, coach: p.coach, goalKm: goalKm(p.goal),
        phases: p.mode === 'run' && p.guided ? buildPhases(week) : [], rate: v.rate, volume: v.volume, language: v.language, music: v.music,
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
    setMsg('Saved.');
    onClose?.();
  }

  function discardRun() {
    if (!snap) return;
    resolve(snap);
    setMsg('');
    onClose?.();
  }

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
          {p.mode === 'run' && (
            <div className="card">
              <div className="chips">
                <button className={`chip ${p.guided ? 'on' : ''}`} aria-pressed={p.guided} onClick={() => setP({ ...p, guided: !p.guided })}>Guided intervals</button>
                <button className={`chip ${p.coach ? 'on' : ''}`} aria-pressed={p.coach} onClick={() => setP({ ...p, coach: !p.coach })}>Pace coaching</button>
              </div>
              {p.guided && <p className="dim" style={{ marginTop: 10 }}>Week {week}: 5 min warm-up walk, {iv.rounds} rounds of jog {mmss(iv.jog)} and walk {mmss(iv.walk)}, 5 min cool-down.</p>}
              <label className="lbl" htmlFor="tp">Target pace (min:sec per km)</label>
              <input id="tp" inputMode="numeric" placeholder="7:30" value={p.target} onChange={(e) => setP({ ...p, target: e.target.value })} />
              {parsePace(p.target) === null && <p className="msg err" role="alert">Use a pace like 7:30, between 3:00 and 20:00.</p>}
            </div>
          )}
          <div className="card">
            <p className="lbl" style={{ marginTop: 0 }}>Distance goal (optional)</p>
            <div className="chips">
              {GOAL_CHOICES.map((g) => (
                <button key={g || 'none'} className={`chip ${p.goal === g ? 'on' : ''}`} aria-pressed={p.goal === g} onClick={() => setP({ ...p, goal: g })}>{g ? `${g} km` : 'No goal'}</button>
              ))}
            </div>
            <label className="lbl" htmlFor="gk">Goal in km (pick one above or type your own)</label>
            <input id="gk" inputMode="decimal" placeholder="e.g. 2.5" value={p.goal} onChange={(e) => setP({ ...p, goal: e.target.value })} />
            {p.goal !== '' && goalKm(p.goal) === 0 && <p className="msg err" role="alert">Use a distance between 0.2 and 100 km.</p>}
            {goalKm(p.goal) > 0 && <p className="dim" style={{ marginTop: 8 }}>The coach warns you when you are nearly there, then asks which muscle group to train next.</p>}
          </div>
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
        return (
          <>
            <p className="big-time">{fmtTime(snap.activeSec)}</p>
            <p className="dim" style={{ textAlign: 'center', marginTop: 6 }}>{snap.paused ? 'Paused' : snap.phaseLabel ? `${snap.phaseLabel} · ${snap.phaseRemaining} s left` : 'Tracking'}</p>
            <div className="card">
              <div className="row"><span>Distance</span><b>{km.toFixed(2)} km</b></div>
              <div className="row"><span>Pace now</span><b>{fmtPace(cur)} /km</b></div>
              <div className="row"><span>Speed</span><b>{(snap.speedMs * 3.6).toFixed(1)} km/h</b></div>
              <div className="row"><span>Average pace</span><b>{fmtPace(km > 0.01 ? snap.activeSec / km : null)} /km</b></div>
              <div className="row"><span>Calories (estimate)</span><b>{kcalText(snap.mode, km)}</b></div>
              {snap.goalM > 0 && <div className="row"><span>Goal</span><b>{km.toFixed(2)} / {(snap.goalM / 1000).toFixed(2)} km</b></div>}
              <div className="row"><span>GPS signal</span><b>{gps}</b></div>
            </div>
            {snap.goalNear && <NextTarget title={snap.goalReached ? 'Goal reached. Choose your next target' : 'Almost there. Choose your next target'} />}
            <Route pts={route} />
            <button className="btn" onClick={() => (snap.paused ? FitPilot.resumeRun() : FitPilot.pauseRun()).catch(() => undefined)}>{snap.paused ? 'Resume' : 'Pause'}</button>
            <button className="btn" onClick={() => FitPilot.stopRun().catch(() => undefined)}>Stop and review</button>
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
            {snap.goalM > 0 && <NextTarget title="Choose your next target" />}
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
