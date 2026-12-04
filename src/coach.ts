import type { Step } from './steps';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const word = (n: number): string => NUM[n] ?? String(n);

/** "Incline push-up (hands on chair)" is spoken as "Incline push-up". */
export const plainName = (name: string): string => name.replace(/\s*\(.*\)/, '');

/** How long the voice needs for a line, with a margin, so the next cue does not cut it off. */
const speakMs = (text: string): number => 900 + text.trim().split(/\s+/).length * 480;

export interface CoachEvent {
  at: number; // milliseconds after the set starts
  say?: string;
  rep?: number; // the rep count to show
  left?: number; // seconds left to show on a hold
  end?: boolean; // the set is over
}

/** Total reps a set adds up to, counting both sides when the exercise is done per side. */
export const repsPerSet = (s: Pick<Step, 'hi' | 'perSide'>): number => s.hi * (s.perSide ? 2 : 1);

/**
 * Everything the coach does in one set, in order: names the exercise and the number to do, counts in
 * three, two, one, then counts the reps (or the seconds of a hold) aloud with a few encouraging calls.
 * It needs no camera and does not look at the user.
 */
export function workTimeline(step: Step): CoachEvent[] {
  const name = plainName(step.ex.name);
  const amount = step.timed !== null ? `Hold for ${step.timed} seconds.` : `${word(step.hi)} reps${step.perSide ? ' on each side' : ''}.`;
  const intro = `Let's do ${name}. Set ${word(step.setNo)} of ${word(step.total)}. ${amount} Get in position.`;
  const events: CoachEvent[] = [{ at: 0, say: intro }];
  let t = speakMs(intro);
  for (const n of ['three', 'two', 'one']) { events.push({ at: t, say: n }); t += 1000; }

  if (step.timed !== null) {
    const total = step.timed;
    events.push({ at: t, say: 'Hold!', left: total });
    for (let s = 1; s <= total; s++) {
      const left = total - s;
      let say: string | undefined;
      if (left === 0) say = 'Time. Well done.';
      else if (left <= 3) say = word(left);
      else if (total >= 20 && left === Math.floor(total / 2)) say = 'Halfway.';
      else if (total > 20 && left === 10) say = 'Ten seconds left.';
      events.push({ at: t + s * 1000, left, say });
    }
    events.push({ at: t + total * 1000 + 1800, end: true });
    return events;
  }

  events.push({ at: t, say: 'Go!' });
  t += 900;
  const tempo = 2800 + step.holdSec * 1000;
  const sides = step.perSide ? 2 : 1;
  let rep = 0;
  for (let side = 1; side <= sides; side++) {
    for (let i = 1; i <= step.hi; i++) {
      rep += 1;
      const remaining = step.hi - i;
      let say = word(i);
      if (remaining === 0) say += side === sides ? '. That is the set. Well done.' : '. Switch sides.';
      else if (remaining === 1) say += '. One more.';
      else if (remaining === 2 && step.hi >= 8) say += '. Two more.';
      else if (i === Math.ceil(step.hi / 2) && step.hi >= 8) say += '. Halfway.';
      events.push({ at: t, say, rep });
      if (remaining === 0 && side < sides) t += 2200; // extra time to change sides
      if (!(remaining === 0 && side === sides)) t += tempo;
    }
  }
  events.push({ at: t + 3000, end: true });
  return events;
}

/** What the coach says when a rest starts. */
export const restLine = (step: Step, next: Step): string =>
  `Rest for ${word(step.ex.rest)} seconds. Next up, ${plainName(next.ex.name)}.`;
