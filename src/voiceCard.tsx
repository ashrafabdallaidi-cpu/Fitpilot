import { useEffect, useState } from 'react';
import { FitPilot, isNative, type InstalledVoice } from './native';
import { coachSay, saveVoicePrefs, TEMPOS, voicePrefs, type VoicePrefs } from './voice';

/** How the coach sounds and how fast it counts reps. */
export function VoiceCard() {
  const [p, setP] = useState<VoicePrefs>(voicePrefs);
  const [voices, setVoices] = useState<InstalledVoice[]>([]);
  const patch = (x: Partial<VoicePrefs>) => setP((cur) => ({ ...cur, ...x }));

  useEffect(() => { if (isNative) FitPilot.listVoices().then((r) => setVoices(r.voices)).catch(() => undefined); }, []);
  useEffect(() => {
    saveVoicePrefs(p);
    if (isNative) FitPilot.setVoice({ name: p.voice || null }).catch(() => undefined);
  }, [p]);

  const hasBritish = voices.some((v) => v.language.toLowerCase().replace('_', '-') === 'en-gb');
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Coach voice</h2>
      <p className="dim" style={{ marginTop: 6 }}>
        The coach counts your reps and calls out your runs in a firm British male voice. It does not read exercise instructions aloud.
      </p>
      <label className="lbl" htmlFor="vc-lang">Language</label>
      <select id="vc-lang" value={p.language} onChange={(e) => patch({ language: e.target.value, voice: '' })}>
        <option value="en-GB">English (UK)</option><option value="en-US">English (US)</option><option value="sw-KE">Swahili (Kenya)</option>
      </select>
      {isNative && voices.length > 0 && (
        <>
          <label className="lbl" htmlFor="vc-voice">Voice</label>
          <select id="vc-voice" value={p.voice} onChange={(e) => patch({ voice: e.target.value })}>
            <option value="">Automatic (best British male voice)</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.recommended ? 'Recommended: ' : ''}{v.name} ({v.language})</option>)}
          </select>
        </>
      )}
      {isNative && p.language === 'en-GB' && voices.length > 0 && !hasBritish && (
        <>
          <p className="msg err" role="alert">No British English voice is installed on this phone, so the coach falls back to another voice. Install one for the natural sound.</p>
          <button className="btn" onClick={() => FitPilot.openVoiceSettings().catch(() => undefined)}>Open voice settings</button>
          <p className="dim" style={{ marginTop: 8 }}>Choose Google as the engine, then Install voice data, then English (UK).</p>
        </>
      )}
      <label className="lbl" htmlFor="vc-vol">Volume {p.volume}%</label>
      <input id="vc-vol" type="range" min={20} max={100} step={5} value={p.volume} onChange={(e) => patch({ volume: Number(e.target.value) })} />
      <label className="lbl" htmlFor="vc-rate">Speaking speed {p.rate.toFixed(1)}×</label>
      <input id="vc-rate" type="range" min={0.7} max={1.3} step={0.1} value={p.rate} onChange={(e) => patch({ rate: Number(e.target.value) })} />
      <label className="lbl" htmlFor="vc-tempo">Time between counted reps</label>
      <select id="vc-tempo" value={p.tempo} onChange={(e) => patch({ tempo: Number(e.target.value) })}>
        {TEMPOS.map((t) => <option key={t} value={t}>{t} seconds</option>)}
      </select>
      <label className="lbl" htmlFor="vc-music">Music while the coach speaks</label>
      <select id="vc-music" value={p.music} onChange={(e) => patch({ music: e.target.value as VoicePrefs['music'] })}>
        <option value="pause">Mute it, then resume</option>
        <option value="lower">Lower it, then bring it back</option>
      </select>
      <button className="btn" onClick={() => coachSay('Let us now do push-ups. Starting in three, two, one. One. Two. Three.')}>Test voice</button>
    </div>
  );
}
