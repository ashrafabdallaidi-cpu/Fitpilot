import { useState } from 'react';
import { REP_SECONDS_CHOICES, repSeconds, setRepSeconds } from './coachPrefs';

/** How fast the coach counts reps aloud. Used by every coached set from the next one on. */
export function CountingCard() {
  const [secs, setSecs] = useState(repSeconds);
  return (
    <div className="card">
      <h2 style={{ margin: 0 }}>Coach counting</h2>
      <p className="dim" style={{ marginTop: 6 }}>How the coach paces your reps. A longer gap suits slower, more controlled reps.</p>
      <label className="lbl" htmlFor="rep-pace">Time between counted reps</label>
      <select id="rep-pace" value={String(secs)} onChange={(e) => { const n = Number(e.target.value); setRepSeconds(n); setSecs(n); }}>
        {REP_SECONDS_CHOICES.map((n) => <option key={n} value={String(n)}>{n} seconds</option>)}
      </select>
    </div>
  );
}
