import { useEffect } from 'react';
import { schedule, type Group } from './data/program';
import { say } from './voice';
import { tickOf } from './ticks';
import { plan } from './data/program';

// What the muscle groups are called when choosing the next workout
export const PICK: Record<Group, string> = {
  chest: 'Chest', core: 'Stomach and core', glutes: 'Thighs and glutes', biceps: 'Biceps',
  triceps: 'Triceps', forearms: 'Forearms', shoulders: 'Shoulders', neck: 'Neck',
};
const ORDER: Group[] = ['chest', 'core', 'glutes', 'biceps', 'triceps', 'shoulders', 'forearms', 'neck'];

/** The first muscle group on today's plan that has no exercise checked off yet, or null on a rest or running day. */
export function suggestedGroup(week: number, now = new Date()): Group | null {
  const groups = schedule[now.getDay()].groups;
  const open = groups.find((g) => plan({ title: '', run: false, groups: [g] }, week)[0]?.items.some((e) => !tickOf(e.id)));
  return open ?? null;
}

/** After a run: the coach says what is next on the plan, and the user picks the muscle group to train. */
export function NextWorkout({ week, onPick, onSkip }: { week: number; onPick: (g: Group) => void; onSkip: () => void }) {
  const suggested = suggestedGroup(week);
  useEffect(() => {
    say(suggested
      ? `Well done. Your next workout is ${PICK[suggested]}. Tap it to begin, or choose another muscle group.`
      : 'Well done. Choose the muscle group you want to train next.');
  }, []);
  return (
    <>
      <h1>Next workout</h1>
      <p className="dim">{suggested ? `On your plan today: ${PICK[suggested]}. Choose it or pick any other.` : 'Pick the muscle group you want to train now.'}</p>
      <div className="pickgrid">
        {ORDER.map((g) => (
          <button key={g} className={`chip pick ${g === suggested ? 'on' : ''}`} onClick={() => onPick(g)}>{PICK[g]}</button>
        ))}
      </div>
      <button className="link" onClick={onSkip}>Skip, I am done for now</button>
    </>
  );
}
