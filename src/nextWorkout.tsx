import { useEffect, useState } from 'react';
import type { Day, Group } from './data/program';
import { CHOICES, labelOf, suggestion } from './nextGroup';
import { buildSteps } from './steps';
import { hush, say } from './coach';
import { syncNow } from './syncNow';
import { SessionRunner } from './session';

/** Shown when a run is saved: the coach suggests a muscle group, the person picks one, and the coach leads that workout. */
export function NextWorkout({ week, onClose }: { week: number; onClose: () => void }) {
  const [picked, setPicked] = useState<Group | null>(null);
  const [suggested] = useState(() => suggestion());
  const name = labelOf(suggested.group);
  useEffect(() => {
    say(`Run saved. Well done. Your next workout: I suggest ${name}. Tap it to start, or choose another muscle group.`);
  }, []);

  if (picked) {
    const day: Day = { title: labelOf(picked), run: false, groups: [picked] };
    return <SessionRunner title={labelOf(picked)} steps={buildSteps(day, week, 3)} onClose={onClose} />;
  }

  const finish = () => { hush(); say('Done for today. Well done.'); void syncNow(); onClose(); };
  const tiles = [CHOICES.find((c) => c.group === suggested.group)!, ...CHOICES.filter((c) => c.group !== suggested.group)];
  return (
    <>
      <h1>Next workout</h1>
      <p className="dim">{suggested.reason === 'plan' ? `On your plan today: ${name}.` : `${name} is what you have trained least this week.`} Choose it or pick any other.</p>
      <div className="pick-grid">
        {tiles.map((c) => (
          <button key={c.group} className={`pick ${c.group === suggested.group ? 'on' : ''}`} onClick={() => setPicked(c.group)}>{c.label}</button>
        ))}
      </div>
      <button className="link" onClick={finish}>Skip, I am done for now</button>
    </>
  );
}
