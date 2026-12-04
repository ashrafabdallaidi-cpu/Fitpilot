import { phaseOf, plan, type Day, type Exercise } from './data/program';

export interface Target {
  total: number; target: string; timed: number | null; lo: number; hi: number;
  perSide: boolean; // "8 per side": count both sides
  holdSec: number; // "hold 5 s" after each rep
}

/** Reads an exercise's prescription such as "3 × 8–12" or "3 × 20–45 s". `cap` limits the number of sets. */
export function parseTarget(ex: Exercise, cap: number): Target {
  const m = /^(\d+) × (.+)$/.exec(ex.sets);
  const total = Math.min(m ? Number(m[1]) : 3, cap);
  const target = m ? m[2] : ex.sets;
  const n = /(\d+)(?:–(\d+))?/.exec(target);
  const lo = n ? Number(n[1]) : 10;
  const hi = n ? Number(n[2] ?? n[1]) : 10;
  const timed = /^\d+(?:–\d+)? s\b/.test(target) ? hi : null; // seconds-based holds get a countdown
  const hold = /hold (\d+) s/.exec(target);
  return { total, target, timed, lo, hi, perSide: /per (side|leg|arm)/.test(target), holdSec: hold ? Number(hold[1]) : 0 };
}

export interface Step {
  ex: Exercise; setNo: number; total: number; target: string; timed: number | null; hi: number;
  lo: number; perSide: boolean; holdSec: number;
}

export const setCap = (week: number): number => (phaseOf(week).id === 1 ? 2 : 3);

function stepsFor(ex: Exercise, cap: number): Step[] {
  const t = parseTarget(ex, cap);
  return Array.from({ length: t.total }, (_, k) => ({ ex, setNo: k + 1, total: t.total, target: t.target, timed: t.timed, hi: t.hi, lo: t.lo, perSide: t.perSide, holdSec: t.holdSec }));
}

/** Flattens a day's plan into one entry per set. Foundation weeks cap every exercise at 2 sets. */
export function buildSteps(day: Day, week: number): Step[] {
  const cap = setCap(week);
  return plan(day, week).flatMap((group) => group.items.flatMap((ex) => stepsFor(ex, cap)));
}

/** Every set of one exercise, for coaching it on its own from the library. */
export function buildExerciseSteps(ex: Exercise, week: number): Step[] {
  return stepsFor(ex, setCap(week));
}
