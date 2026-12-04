import { useEffect, useState } from 'react';
import type { Day, Group } from './data/program';
import { CHOICES, labelOf, suggestGroup } from './nextGroup';
import { buildSteps } from './steps';
import { hush, say } from './coach';
import { syncNow } from './syncNow';
import { SessionRunner } from './session';

/** Shown when a run is saved: the coach suggests a muscle group, the person picks one, and the coach leads that workout. */
export function NextWorkout({ week, onClose }: { week: number; onClose: () => void }) {
  const [picked, setPicked] = useState<Group | null>(null);
  const [suggested] = useState(() => suggestGroup());
  useEffect(() => {
    say(`Run saved. Well done. Your next workout: I suggest ${labelOf(suggested)}. Tap it to start, or choose another muscle group.`);
  }, []);

  if (picked) {
    const day: Day = { title: labelOf(picked), run: false, groups: [picked] };
    return <SessionRunner title={labelOf(picked)} steps={buildSteps(day, week, 3)} onClose={onClose} />;
  }

  const finish = () => { hush(); say('Done for today. Well done.'); void syncNow(); onClose(); };
  return (
    <>
      <h1>Next workout</h1>
      <p className="dim">Your run is saved. Pick what to train next and the coach will lead it.</p>
      <button className="btn" onClick={() => setPicked(suggested)}>Start {labelOf(suggested)} (suggested)</button>
      <p className="lbl">Or choose another</p>
      <div className="chips">
        {CHOICES.filter((c) => c.group !== suggested).map((c) => (
          <button key={c.group} className="chip" onClick={() => setPicked(c.group)}>{c.label}</button>
        ))}
      </div>
      <button className="link" onClick={finish}>I am done for today</button>
    </>
  );
}
