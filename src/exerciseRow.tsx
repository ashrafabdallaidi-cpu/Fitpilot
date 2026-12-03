import { useState } from 'react';
import { gearLabel, type Exercise } from './data/program';
import { howTo } from './data/instructions';
import { savedAlarm } from './alarms';
import { speak } from './native';
import { ExerciseDiagram } from './diagram';

export function ExerciseRow({ e }: { e: Exercise }) {
  const [open, setOpen] = useState(false);
  const h = howTo[e.id];
  return (
    <div>
      <button className="ex-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{e.name}<br /><span className="dim">{gearLabel[e.gear]} · rest {e.rest}s · level {e.level}</span></span>
        <b>{e.sets}</b>
      </button>
      {open && h && (
        <div className="ex-body">
          <ExerciseDiagram id={e.id} />
          <p>{h[0]}</p>
          <p className="dim"><b>Avoid:</b> {h[1]}</p>
          <p className="dim"><b>Safety:</b> {h[2]}</p>
          <button className="chip" style={{ marginTop: 10 }} onClick={() => { const v = savedAlarm(); speak(`${e.name}. ${h[0]} Avoid: ${h[1]} Safety: ${h[2]}`, v.rate, v.volume / 100, v.language).catch(() => undefined); }}>Hear it</button>
        </div>
      )}
    </div>
  );
}
