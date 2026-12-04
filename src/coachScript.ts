import type { Step } from './steps';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** How long each counted rep lasts. A steady two and a half seconds is a controlled push-up or squat. */
export const REP_MS = 2400;

export const numWord = (n: number): string => NUM[n] ?? String(n);

/** "Hammer curl (water jugs)" is spoken as "Hammer curl". */
export const cleanName = (name: string): string => name.replace(/\s*\(.*?\)/g, '').trim();

/** Exercises done once on each side or leg: the coach counts the first side, then asks for a switch. */
export const perSide = (target: string): boolean => /per (side|leg|arm)/i.test(target);

/** Reps the coach counts in one set, both sides included. */
export const repsInSet = (s: Step): number => s.hi * (perSide(s.target) ? 2 : 1);

/** What the coach says before the 3-2-1: the exercise, how many, and to get ready. */
export function introLine(s: Step): string {
  const name = cleanName(s.ex.name);
  const side = perSide(s.target) ? ' on each side' : '';
  const what = s.timed !== null ? `Hold for ${s.timed} seconds${side}` : `${numWord(s.hi)} reps${side}`;
  if (s.setNo === 1) return `Let's do ${name}. ${s.total} ${s.total === 1 ? 'set' : 'sets'}. ${what}. Get ready.`;
  return `Set ${s.setNo}. ${what}. Get ready.`;
}

/** The number, with a nudge on the last three reps. */
export function repLine(rep: number, total: number): string {
  const left = total - rep;
  if (left === 0) return `${numWord(rep)}. Done.`;
  if (left === 1) return `${numWord(rep)}. One more.`;
  if (left === 2) return `${numWord(rep)}. Two more.`;
  return numWord(rep);
}

/** Spoken during a timed hold. `left` is the seconds remaining. Most seconds are silent. */
export function holdLine(left: number, total: number): string | null {
  if (left > 0 && left <= 3) return numWord(left);
  if (total >= 20 && left === Math.floor(total / 2)) return 'Halfway.';
  return null;
}

/** What the coach says as the rest starts: what is finished, how long to rest, and what comes next. */
export function restLine(cur: Step, nxt: Step): string {
  const same = cur.ex.id === nxt.ex.id;
  const lead = same ? `Set ${cur.setNo} done.` : `${cleanName(cur.ex.name)} done. Well done.`;
  const next = same ? `Next, set ${nxt.setNo} of ${nxt.total}.` : `Next, ${cleanName(nxt.ex.name)}.`;
  return `${lead} Rest ${cur.ex.rest} seconds. ${next}`;
}
