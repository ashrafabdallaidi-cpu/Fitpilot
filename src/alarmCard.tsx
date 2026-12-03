import { useEffect, useState } from 'react';
import { FitPilot, isNative, speak, type DeviceInfo } from './native';
import { savedAlarm, syncAlarms, type AlarmPrefs } from './alarms';
import { save } from './store';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // position + 1 = Android day number

export function AlarmCard() {
  const [p, setP] = useState<AlarmPrefs>(savedAlarm);
  const [needsExact, setNeedsExact] = useState(false);
  const [error, setError] = useState('');
  const [voices, setVoices] = useState<{ name: string; language: string }[]>([]);
  const patch = (x: Partial<AlarmPrefs>) => setP((cur) => ({ ...cur, ...x }));
  useEffect(() => { if (isNative) FitPilot.listVoices().then((r) => setVoices(r.voices)).catch(() => undefined); }, []);
  useEffect(() => { if (isNative) FitPilot.setVoice({ name: p.voice || null }).catch(() => undefined); }, [p.voice]);

  useEffect(() => {
    save('alarm', p);
    let live = true;
    syncAlarms(p)
      .then((r) => { if (live) { setNeedsExact(!r.exact); setError(''); } })
      .catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : 'Could not schedule alarms.'); });
    return () => { live = false; };
  }, [p]);

  async function toggle(on: boolean) {
    if (on && isNative) {
      try { await FitPilot.requestPermissions({ permissions: ['notifications'] }); } catch { /* alarms still ring and speak without it */ }
    }
    patch({ enabled: on });
  }
  const toggleDay = (d: number) => patch({ days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d].sort() });

  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Morning alarm</h2>
      <p className="dim" style={{ marginTop: 6 }}>Speaks your wake-up, preparation and start messages. Turning it on asks for notification permission so you get a Snooze button. It still speaks if you say no.</p>
      <div className="chips">
        <button className={`chip ${p.enabled ? 'on' : ''}`} aria-pressed={p.enabled} onClick={() => toggle(!p.enabled)}>{p.enabled ? 'Alarm on' : 'Alarm off'}</button>
      </div>
      {!isNative && <p className="msg ok">Alarms only run in the installed Android app.</p>}
      {error && <p className="msg err" role="alert">{error}</p>}
      {needsExact && (
        <>
          <p className="msg err" role="alert">Android is limiting alarm accuracy. Allow exact alarms so it rings on time.</p>
          <button className="btn" onClick={() => FitPilot.openExactAlarmSettings()}>Allow exact alarms</button>
        </>
      )}
      <label className="lbl" htmlFor="al-wake">Wake-up time</label>
      <input id="al-wake" type="time" value={p.wake} onChange={(e) => e.target.value && patch({ wake: e.target.value })} />
      <label className="lbl" htmlFor="al-session">Session start time</label>
      <input id="al-session" type="time" value={p.session} onChange={(e) => e.target.value && patch({ session: e.target.value })} />
      <p className="lbl">Days</p>
      <div className="chips">
        {DAYS.map((d, i) => (
          <button key={i} className={`chip ${p.days.includes(i + 1) ? 'on' : ''}`} aria-pressed={p.days.includes(i + 1)} onClick={() => toggleDay(i + 1)}>{d}</button>
        ))}
      </div>
      <div className="chips" style={{ marginTop: 14 }}>
        <button className={`chip ${p.prep ? 'on' : ''}`} aria-pressed={p.prep} onClick={() => patch({ prep: !p.prep })}>Preparation reminder</button>
        <button className={`chip ${p.vibrate ? 'on' : ''}`} aria-pressed={p.vibrate} onClick={() => patch({ vibrate: !p.vibrate })}>Vibrate</button>
      </div>
      <label className="lbl" htmlFor="al-vol">Voice volume {p.volume}%</label>
      <input id="al-vol" type="range" min={20} max={100} step={5} value={p.volume} onChange={(e) => patch({ volume: Number(e.target.value) })} />
      <label className="lbl" htmlFor="al-rate">Speaking speed {p.rate.toFixed(1)}×</label>
      <input id="al-rate" type="range" min={0.7} max={1.3} step={0.1} value={p.rate} onChange={(e) => patch({ rate: Number(e.target.value) })} />
      <label className="lbl" htmlFor="al-lang">Voice language</label>
      <select id="al-lang" value={p.language} onChange={(e) => patch({ language: e.target.value })}>
        <option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="sw-KE">Swahili (Kenya)</option>
      </select>
      {voices.length > 0 && (
        <>
          <label className="lbl" htmlFor="al-voice">Voice</label>
          <select id="al-voice" value={p.voice} onChange={(e) => patch({ voice: e.target.value })}>
            <option value="">Default for the language</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.language})</option>)}
          </select>
        </>
      )}
      <label className="lbl" htmlFor="al-snooze">Snooze</label>
      <select id="al-snooze" value={p.snoozeMinutes} onChange={(e) => patch({ snoozeMinutes: Number(e.target.value) })}>
        {[5, 10, 15].map((m) => <option key={m} value={m}>{m} minutes</option>)}
      </select>
      <label className="lbl" htmlFor="al-m1">Wake-up message</label>
      <textarea id="al-m1" value={p.msgWake} onChange={(e) => patch({ msgWake: e.target.value })} />
      <label className="lbl" htmlFor="al-m2">Preparation message</label>
      <textarea id="al-m2" value={p.msgPrep} onChange={(e) => patch({ msgPrep: e.target.value })} />
      <label className="lbl" htmlFor="al-m3">Start message</label>
      <textarea id="al-m3" value={p.msgSession} onChange={(e) => patch({ msgSession: e.target.value })} />
      <button className="btn" onClick={() => speak(p.msgWake, p.rate, p.volume / 100, p.language)}>Test voice</button>
    </div>
  );
}

export function DeviceCard() {
  const [d, setD] = useState<DeviceInfo | null>(null);
  useEffect(() => {
    if (isNative) FitPilot.deviceInfo().then(setD).catch(() => undefined);
  }, []);
  if (!d) return null;
  const xos = /infinix|tecno|itel|transsion/i.test(d.manufacturer);
  const yes = (b: boolean) => (b ? 'Yes' : 'No');
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>This phone</h2>
      <div className="row"><span>Device</span><b>{d.manufacturer} {d.model}</b></div>
      <div className="row"><span>Android</span><b>{d.release} (API {d.sdk})</b></div>
      <div className="row"><span>Free storage</span><b>{Math.round(d.freeStorageMb / 1024 * 10) / 10} GB</b></div>
      <div className="row"><span>Battery</span><b>{d.batteryPercent}%</b></div>
      <div className="row"><span>GPS · camera · step counter</span><b>{yes(d.hasGps)} · {yes(d.hasCamera)} · {yes(d.hasStepCounter)}</b></div>
      <div className="row"><span>Exact alarms allowed</span><b>{yes(d.exactAlarms)}</b></div>
      {!d.batteryUnrestricted && (
        <>
          <p className="msg err" role="alert">Battery optimisation can stop alarms and tracking.</p>
          <button className="btn" onClick={() => FitPilot.openBatterySettings()}>Open battery settings</button>
        </>
      )}
      {xos && (
        <p className="dim" style={{ marginTop: 12 }}>
          On Infinix (XOS): open Settings, Apps, FITPILOT, Battery, and choose No restrictions. In Phone Master, allow FITPILOT to auto-start, and lock it in Recents. Menu names vary by XOS version. Force-stopping the app or removing its permissions cancels alarms and tracking until you open it again.
        </p>
      )}
    </div>
  );
}
